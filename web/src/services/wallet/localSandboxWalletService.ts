import { WALLET_CONFIG } from './config';
import {
  appendEntryIdempotent,
  buildWithdrawalReversalEntry,
  computeBalances,
  entriesToCsv,
  isEarningKind,
  maskBankAccount,
  maskUpiId,
  settleMatureEntries,
  validateBankDetails,
  validateUpiId,
  validateWithdrawalRequest,
} from './ledger';
import type {
  AskReservation,
  LedgerEntry,
  PayoutMethod,
  WalletBalances,
  WithdrawalRecord,
} from './types';
import type {
  AddPayoutMethodInput,
  AppShareOfferSync,
  AppShareRequestSync,
  RequestWithdrawalInput,
  TransactionFilter,
  WalletService,
} from './walletService';

const DB_NAME = 'homeview_wallet_sandbox_v1';
const STORE_NAME = 'state';
const STATE_KEY = 'wallet_doc';
const ACCOUNT_ID = 'home-main';

interface PersistedSandboxState {
  seeded: boolean;
  entries: LedgerEntry[];
  reservations: AskReservation[];
  payoutMethods: PayoutMethod[];
  withdrawals: WithdrawalRecord[];
  fastSettlement: boolean;
  failNextPayout: boolean;
}

function buildInitialSeedState(): PersistedSandboxState {
  return {
    seeded: true,
    entries: [],
    reservations: [],
    payoutMethods: [],
    withdrawals: [],
    fastSettlement: false,
    failNextPayout: false,
  };
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbState(): Promise<PersistedSandboxState | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as PersistedSandboxState | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbState(state: PersistedSandboxState): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export class LocalSandboxWalletService implements WalletService {
  readonly mode = 'sandbox' as const;
  private state: PersistedSandboxState | null = null;
  private initPromise: Promise<PersistedSandboxState> | null = null;
  private listeners = new Set<() => void>();
  private activeTimers = new Set<ReturnType<typeof setTimeout>>();

  private emit() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // never crash subscribers
      }
    });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private async ensureState(): Promise<PersistedSandboxState> {
    if (this.state) {
      const settled = settleMatureEntries(this.state.entries, Date.now());
      if (settled.some((e, i) => e.status !== this.state!.entries[i]?.status)) {
        this.state = { ...this.state, entries: settled };
        await writeIdbState(this.state);
      }
      return this.state;
    }
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const stored = await readIdbState();
        if (stored && stored.seeded) {
          const normalized = settleMatureEntries(stored.entries, Date.now())
            .filter(
              (e) =>
                (e.kind as string) !== 'earn_grid' &&
                !e.id.startsWith('hv-tx-100') &&
                !e.idempotencyKey.startsWith('seed_') &&
                !e.note.includes('@demo') &&
                !e.methodMasked?.includes('@demo')
            );
          const cleanedMethods = (stored.payoutMethods ?? []).filter(
            (m) => m.id !== 'pm-seed-upi' && !m.maskedDetail.includes('@demo')
          );
          const cleanedWithdrawals = (stored.withdrawals ?? []).filter(
            (w) => w.id !== 'wd-seed-102' && !w.methodMasked.includes('@demo')
          );
          this.state = {
            ...stored,
            entries: normalized,
            payoutMethods: cleanedMethods,
            withdrawals: cleanedWithdrawals,
          };
          await writeIdbState(this.state);
          return this.state;
        }
        const initial = buildInitialSeedState();
        this.state = initial;
        await writeIdbState(initial);
        return initial;
      })();
    }
    return this.initPromise;
  }

  private async save(next: PersistedSandboxState): Promise<void> {
    this.state = next;
    await writeIdbState(next);
    this.emit();
  }

  async getBalances(): Promise<WalletBalances> {
    const s = await this.ensureState();
    return computeBalances(s.entries, s.reservations, ACCOUNT_ID, Date.now());
  }

  async listTransactions(
    filter: TransactionFilter = 'all',
    limit = 10,
    offset = 0
  ): Promise<{ items: LedgerEntry[]; total: number; hasMore: boolean }> {
    const s = await this.ensureState();
    const filtered = s.entries.filter((e) => {
      if (filter === 'earned') return isEarningKind(e.kind) || e.kind === 'topup';
      if (filter === 'spent') return e.kind === 'spend_neighbour';
      if (filter === 'withdrawals') return e.kind === 'withdrawal' || e.kind === 'withdrawal_reversal';
      return true;
    });
    const sorted = [...filtered].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const items = sorted.slice(offset, offset + limit);
    return {
      items,
      total: sorted.length,
      hasMore: offset + items.length < sorted.length,
    };
  }

  async listPayoutMethods(): Promise<PayoutMethod[]> {
    const s = await this.ensureState();
    return [...s.payoutMethods];
  }

  async addPayoutMethod(input: AddPayoutMethodInput): Promise<PayoutMethod> {
    const s = await this.ensureState();
    if (!/^\d{6}$/.test(input.otpCode.trim())) {
      throw new Error('Enter a valid 6-digit verification code.');
    }

    let label: string;
    let maskedDetail: string;

    if (input.type === 'upi') {
      const err = validateUpiId(input.upiId ?? '');
      if (err) throw new Error(err);
      label = 'PhonePe / UPI';
      // Strictly store ONLY the masked form — never raw UPI in browser storage
      maskedDetail = maskUpiId(input.upiId!);
    } else {
      const err = validateBankDetails({
        holderName: input.holderName ?? '',
        accountNumber: input.accountNumber ?? '',
        confirmAccountNumber: input.confirmAccountNumber ?? '',
        ifsc: input.ifsc ?? '',
      });
      if (err) throw new Error(err);
      const bankCode = (input.ifsc ?? 'BANK').trim().toUpperCase().slice(0, 4);
      label = `${bankCode} Bank`;
      // Strictly store ONLY the masked form — never raw account number in browser storage
      maskedDetail = maskBankAccount(bankCode, input.accountNumber!);
    }

    const method: PayoutMethod = {
      id: `pm-${Date.now()}`,
      type: input.type,
      label,
      maskedDetail,
      verified: false,
      createdAt: new Date().toISOString(),
    };

    await this.save({
      ...s,
      payoutMethods: [...s.payoutMethods, method],
    });

    // Sandbox simulates account verification after 2 seconds
    const t = setTimeout(async () => {
      this.activeTimers.delete(t);
      const cur = await this.ensureState();
      const updated = cur.payoutMethods.map((m) =>
        m.id === method.id ? { ...m, verified: true } : m
      );
      await this.save({ ...cur, payoutMethods: updated });
    }, 2000);
    this.activeTimers.add(t);

    return method;
  }

  async removePayoutMethod(id: string): Promise<void> {
    const s = await this.ensureState();
    await this.save({
      ...s,
      payoutMethods: s.payoutMethods.filter((m) => m.id !== id),
    });
  }

  async topUp(amountPaise: number, idempotencyKey?: string): Promise<LedgerEntry> {
    const s = await this.ensureState();
    const amt = Math.trunc(amountPaise);
    if (!Number.isInteger(amt) || amt < 10_000 || amt > 1_000_000) {
      throw new Error('Add between Rs 100 and Rs 10,000 in demo mode.');
    }
    const nowIso = new Date().toISOString();
    const id = `hv-topup-${Date.now()}`;
    const entry: LedgerEntry = {
      id,
      accountId: ACCOUNT_ID,
      direction: 'credit',
      amountPaise: amt,
      kind: 'topup',
      refType: 'sandbox_topup',
      refId: id,
      status: 'ready',
      createdAt: nowIso,
      availableAt: nowIso,
      note: 'Money added',
      idempotencyKey: idempotencyKey ?? id,
    };
    const { entries } = appendEntryIdempotent(s.entries, entry, s.reservations, Date.now());
    await this.save({ ...s, entries });
    return entry;
  }

  async requestWithdrawal(input: RequestWithdrawalInput): Promise<WithdrawalRecord> {
    const s = await this.ensureState();

    // Idempotent replay check
    const existing = s.withdrawals.find((w) => w.idempotencyKey === input.idempotencyKey);
    if (existing) return existing;

    if (!/^\d{6}$/.test(input.otpCode.trim())) {
      throw new Error('Enter a valid 6-digit verification code.');
    }

    const balances = computeBalances(s.entries, s.reservations, ACCOUNT_ID, Date.now());
    const method = s.payoutMethods.find((m) => m.id === input.payoutMethodId) ?? null;

    const validationError = validateWithdrawalRequest({
      amountPaise: input.amountPaise,
      availablePaise: balances.availablePaise,
      withdrawals: s.withdrawals,
      method,
      nowMs: Date.now(),
    });
    if (validationError) {
      throw new Error(validationError);
    }

    const nowIso = new Date().toISOString();
    const wdId = `wd-${Date.now()}`;
    const refCode = `HV-WD-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const withdrawal: WithdrawalRecord = {
      id: wdId,
      accountId: ACCOUNT_ID,
      payoutMethodId: method!.id,
      methodMasked: method!.maskedDetail,
      amountPaise: Math.trunc(input.amountPaise),
      feePaise: WALLET_CONFIG.withdrawalFeePaise,
      status: 'requested',
      idempotencyKey: input.idempotencyKey,
      createdAt: nowIso,
      updatedAt: nowIso,
      referenceCode: refCode,
    };

    const debitEntry: LedgerEntry = {
      id: `hv-wd-${Date.now()}`,
      accountId: ACCOUNT_ID,
      direction: 'debit',
      amountPaise: withdrawal.amountPaise,
      kind: 'withdrawal',
      refType: 'withdrawal',
      refId: wdId,
      status: 'processing',
      createdAt: nowIso,
      availableAt: nowIso,
      note: `Withdrawn to ${method!.maskedDetail}`,
      idempotencyKey: `debit_${input.idempotencyKey}`,
      methodMasked: method!.maskedDetail,
    };

    const { entries } = appendEntryIdempotent(s.entries, debitEntry, s.reservations, Date.now());
    const shouldFail = s.failNextPayout;

    await this.save({
      ...s,
      entries,
      withdrawals: [withdrawal, ...s.withdrawals],
      failNextPayout: false, // consume one-shot failure switch
    });

    // Simulate payout provider progression: Requested -> Processing (2s) -> Sent / Failed (6s)
    const t1 = setTimeout(async () => {
      this.activeTimers.delete(t1);
      const cur = await this.ensureState();
      const nextWithdrawals = cur.withdrawals.map((w) =>
        w.id === wdId ? { ...w, status: 'processing' as const, updatedAt: new Date().toISOString() } : w
      );
      await this.save({ ...cur, withdrawals: nextWithdrawals });
    }, 2000);
    this.activeTimers.add(t1);

    const t2 = setTimeout(async () => {
      this.activeTimers.delete(t2);
      const cur = await this.ensureState();
      if (shouldFail) {
        const failedWd: WithdrawalRecord = {
          ...withdrawal,
          status: 'failed',
          failureReason: 'Partner bank declined the demo transfer.',
          updatedAt: new Date().toISOString(),
        };
        const reversal = buildWithdrawalReversalEntry(failedWd, Date.now());
        const updatedEntries = cur.entries.map((e) =>
          e.refId === wdId && e.kind === 'withdrawal' ? { ...e, status: 'failed' as const } : e
        );
        const { entries: withRev } = appendEntryIdempotent(
          updatedEntries,
          reversal,
          cur.reservations,
          Date.now()
        );
        const nextWithdrawals = cur.withdrawals.map((w) => (w.id === wdId ? failedWd : w));
        await this.save({ ...cur, entries: withRev, withdrawals: nextWithdrawals });
      } else {
        const updatedEntries = cur.entries.map((e) =>
          e.refId === wdId && e.kind === 'withdrawal' ? { ...e, status: 'sent' as const } : e
        );
        const nextWithdrawals = cur.withdrawals.map((w) =>
          w.id === wdId ? { ...w, status: 'sent' as const, updatedAt: new Date().toISOString() } : w
        );
        await this.save({ ...cur, entries: updatedEntries, withdrawals: nextWithdrawals });
      }
    }, 6000);
    this.activeTimers.add(t2);

    return withdrawal;
  }

  async getWithdrawal(id: string): Promise<WithdrawalRecord | null> {
    const s = await this.ensureState();
    return s.withdrawals.find((w) => w.id === id) ?? null;
  }

  async listWithdrawals(): Promise<WithdrawalRecord[]> {
    const s = await this.ensureState();
    return [...s.withdrawals];
  }

  async exportCsv(): Promise<string> {
    const s = await this.ensureState();
    return entriesToCsv(s.entries);
  }

  async syncFromAppShares(
    offers: readonly AppShareOfferSync[],
    requests: readonly AppShareRequestSync[]
  ): Promise<void> {
    const s = await this.ensureState();
    let entries = [...s.entries];
    let changed = false;
    const nowMs = Date.now();

    for (const offer of offers) {
      if (offer.status !== 'done') continue;
      const amountPaise =
        offer.earned_rs > 0
          ? Math.round(offer.earned_rs * 100)
          : Math.round(offer.delivered_kwh * offer.price_per_kwh * 100);
      if (amountPaise <= 0) continue;

      const key = `app_offer_${offer.id}`;
      const existingIdx = entries.findIndex((e) => e.idempotencyKey === key);
      const note = `Earned from ${offer.counterparty_label}`;
      if (existingIdx >= 0) {
        const cur = entries[existingIdx];
        if (cur && (cur.counterparty !== offer.counterparty_label || cur.note !== note)) {
          entries[existingIdx] = {
            ...cur,
            counterparty: offer.counterparty_label,
            note,
          };
          changed = true;
        }
        continue;
      }

      const createdMs = Date.parse(offer.created_at) || nowMs;
      const availableMs = createdMs + WALLET_CONFIG.defaultSettlementHoldMs;
      entries.push({
        id: `hv-offer-${offer.id}`,
        accountId: ACCOUNT_ID,
        direction: 'credit',
        amountPaise,
        kind: 'earn_neighbour',
        refType: 'share',
        refId: offer.id,
        status: availableMs <= nowMs ? 'ready' : 'pending',
        createdAt: new Date(createdMs).toISOString(),
        availableAt: new Date(availableMs).toISOString(),
        note,
        idempotencyKey: key,
        counterparty: offer.counterparty_label,
        kwhDelivered: offer.delivered_kwh,
        pricePerKwhRs: offer.price_per_kwh,
        energyShareId: offer.id,
      });
      changed = true;
    }

    for (const req of requests) {
      if (req.status !== 'done') continue;
      const amountPaise =
        req.paid_rs > 0
          ? Math.round(req.paid_rs * 100)
          : Math.round(req.delivered_kwh * req.price_per_kwh * 100);
      if (amountPaise <= 0) continue;

      const key = `app_req_${req.id}`;
      const existingIdx = entries.findIndex((e) => e.idempotencyKey === key);
      const isOutgoing = req.direction === 'outgoing';
      const note = isOutgoing
        ? `Paid ${req.counterparty_label} for energy`
        : `Earned from ${req.counterparty_label}`;

      if (existingIdx >= 0) {
        const cur = entries[existingIdx];
        if (cur && (cur.counterparty !== req.counterparty_label || cur.note !== note)) {
          entries[existingIdx] = {
            ...cur,
            counterparty: req.counterparty_label,
            note,
          };
          changed = true;
        }
        continue;
      }

      const createdMs = Date.parse(req.created_at) || nowMs;
      const availableMs = isOutgoing
        ? createdMs
        : createdMs + WALLET_CONFIG.defaultSettlementHoldMs;
      entries.push({
        id: `hv-req-${req.id}`,
        accountId: ACCOUNT_ID,
        direction: isOutgoing ? 'debit' : 'credit',
        amountPaise,
        kind: isOutgoing ? 'spend_neighbour' : 'earn_neighbour',
        refType: 'ask',
        refId: req.id,
        status: isOutgoing || availableMs <= nowMs ? 'ready' : 'pending',
        createdAt: new Date(createdMs).toISOString(),
        availableAt: new Date(availableMs).toISOString(),
        note,
        idempotencyKey: key,
        counterparty: req.counterparty_label,
        kwhDelivered: req.delivered_kwh,
        pricePerKwhRs: req.price_per_kwh,
        energyShareId: req.id,
      });
      changed = true;
    }

    if (changed) {
      entries = settleMatureEntries(entries, nowMs);
      await this.save({ ...s, entries });
    }
  }

  async settleNow(): Promise<WalletBalances> {
    const s = await this.ensureState();
    const nowIso = new Date().toISOString();
    const settled = s.entries.map((e) =>
      e.status === 'pending' ? { ...e, status: 'ready' as const, availableAt: nowIso } : e
    );
    await this.save({ ...s, entries: settled });
    return computeBalances(settled, s.reservations, ACCOUNT_ID, Date.now());
  }

  setNextPayoutFail(shouldFail: boolean): void {
    if (this.state) {
      this.state = { ...this.state, failNextPayout: shouldFail };
      void writeIdbState(this.state);
      this.emit();
    }
  }

  getNextPayoutFail(): boolean {
    return this.state?.failNextPayout ?? false;
  }

  setFastSettlement(fast: boolean): void {
    if (this.state) {
      this.state = { ...this.state, fastSettlement: fast };
      void writeIdbState(this.state);
      this.emit();
    }
  }

  getFastSettlement(): boolean {
    return this.state?.fastSettlement ?? false;
  }
}
