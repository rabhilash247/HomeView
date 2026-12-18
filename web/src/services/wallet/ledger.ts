import { WALLET_CONFIG } from './config';
import type {
  AskReservation,
  LedgerEntry,
  LedgerEntryKind,
  PayoutMethod,
  ReconciliationResult,
  WalletBalances,
  WithdrawalRecord,
} from './types';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INR_WHOLE_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Format integer paise as Indian Rupees (e.g. 12840 -> "₹128.40"). */
export function formatPaiseInr(paise: number, wholeIfZeroPaise = false): string {
  const safe = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  if (wholeIfZeroPaise && safe % 100 === 0) {
    return INR_WHOLE_FORMATTER.format(safe / 100);
  }
  return INR_FORMATTER.format(safe / 100);
}

/**
 * Convert energy delivered (kWh * priceRs) into integer paise using half-up rounding
 * once per transaction (never intermediate floats).
 */
export function energyCostToPaise(kwh: number, pricePerKwhRs: number): number {
  if (!Number.isFinite(kwh) || !Number.isFinite(pricePerKwhRs)) {
    throw new Error('Energy amount and price must be finite numbers');
  }
  if (kwh < 0 || pricePerKwhRs < 0) {
    throw new Error('Energy amount and price cannot be negative');
  }
  // Scale kWh to 4 decimals and price to 4 decimals as BigInt for exact half-up rounding to paise
  const kwh4 = BigInt(Math.round(kwh * 10_000));
  const price4 = BigInt(Math.round(pricePerKwhRs * 10_000));
  // kwh4 * price4 has 8 decimals; paise needs 2 decimals -> divide by 10^6 with half-up
  const divisor = 1_000_000n;
  const paise = (kwh4 * price4 + divisor / 2n) / divisor;
  return Number(paise);
}

/** Mask a UPI ID (e.g. "abhilash@okaxis" -> "ab***@okaxis", "test@demo" -> "te***@demo"). */
export function maskUpiId(rawUpi: string): string {
  const clean = rawUpi.trim();
  const [name = '', bank = 'upi'] = clean.split('@');
  const prefix = name.slice(0, 2);
  return `${prefix}***@${bank}`;
}

/** Mask a bank account number (e.g. "123456784821" -> "HDFC ••• 4821"). */
export function maskBankAccount(bankPrefix: string, accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  const last4 = digits.slice(-4).padStart(4, '•');
  const label = bankPrefix.trim().toUpperCase().slice(0, 4) || 'BANK';
  return `${label} ••• ${last4}`;
}

export function validateUpiId(rawUpi: string): string | null {
  const clean = rawUpi.trim();
  if (!clean) return 'Enter a UPI ID like test@demo.';
  if (!WALLET_CONFIG.upiRegex.test(clean)) {
    return 'Check the UPI ID format (for example name@bank).';
  }
  return null;
}

export function validateBankDetails(input: {
  holderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifsc: string;
}): string | null {
  if (input.holderName.trim().length < 2) {
    return 'Enter the account holder name.';
  }
  const acc = input.accountNumber.replace(/\s+/g, '');
  if (!/^\d{9,18}$/.test(acc)) {
    return 'Account number must be 9 to 18 digits.';
  }
  if (acc !== input.confirmAccountNumber.replace(/\s+/g, '')) {
    return 'Account numbers do not match.';
  }
  const ifsc = input.ifsc.trim().toUpperCase();
  if (!WALLET_CONFIG.ifscRegex.test(ifsc)) {
    return 'Check the IFSC code (11 characters, like HDFC0001234).';
  }
  return null;
}

export function isEarningKind(kind: LedgerEntryKind): boolean {
  return kind === 'earn_neighbour' || kind === 'earn_ev';
}

/**
 * Move any pending earnings whose availableAt <= nowMs into ready status (pure).
 */
export function settleMatureEntries(
  entries: readonly LedgerEntry[],
  nowMs: number = Date.now()
): LedgerEntry[] {
  return entries.map((e) => {
    if (e.status === 'pending' && Date.parse(e.availableAt) <= nowMs) {
      return { ...e, status: 'ready' };
    }
    return e;
  });
}

/**
 * Compute available, pending, reserved, and monthly totals purely from ledger entries
 * and active ask reservations. Enforces integer paise and never returns NaN.
 */
export function computeBalances(
  entries: readonly LedgerEntry[],
  reservations: readonly AskReservation[] = [],
  accountId: string = 'home-main',
  nowMs: number = Date.now()
): WalletBalances {
  const settled = settleMatureEntries(entries, nowMs);
  const nowDate = new Date(nowMs);
  const startOfTodayMs = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const startOfMonthMs = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();

  let rawAvailable = 0;
  let pendingPaise = 0;
  let earnedTodayPaise = 0;
  let earnedMonthPaise = 0;
  let spentMonthPaise = 0;
  let withdrawnMonthPaise = 0;
  let earliestPendingMs: number | null = null;

  for (const e of settled) {
    if (e.accountId !== accountId) continue;
    const amt = Math.trunc(e.amountPaise);
    const createdMs = Date.parse(e.createdAt);

    if (e.direction === 'credit') {
      if (e.status === 'pending') {
        pendingPaise += amt;
        const availMs = Date.parse(e.availableAt);
        if (earliestPendingMs === null || availMs < earliestPendingMs) {
          earliestPendingMs = availMs;
        }
      } else if (e.status !== 'failed') {
        rawAvailable += amt;
      }

      if (isEarningKind(e.kind)) {
        if (createdMs >= startOfTodayMs) earnedTodayPaise += amt;
        if (createdMs >= startOfMonthMs) earnedMonthPaise += amt;
      }
    } else {
      // debit
      if (e.status !== 'failed') {
        rawAvailable -= amt;
      }
      if (e.kind === 'spend_neighbour' && createdMs >= startOfMonthMs) {
        spentMonthPaise += amt;
      }
      if (e.kind === 'withdrawal' && (e.status === 'sent' || e.status === 'processing') && createdMs >= startOfMonthMs) {
        withdrawnMonthPaise += amt;
      }
    }
  }

  const reservedPaise = reservations
    .filter((r) => r.accountId === accountId && !r.released)
    .reduce((sum, r) => sum + Math.trunc(r.reservedPaise), 0);

  const availablePaise = Math.max(0, rawAvailable - reservedPaise);

  return {
    availablePaise,
    pendingPaise,
    reservedPaise,
    earnedTodayPaise,
    earnedMonthPaise,
    spentMonthPaise,
    withdrawnMonthPaise,
    nextReadyAt: earliestPendingMs !== null ? new Date(earliestPendingMs).toISOString() : null,
  };
}

/**
 * Append a new entry idempotently (by idempotencyKey or kind+refId) and enforce
 * that debits can never drive available balance below zero.
 */
export function appendEntryIdempotent(
  entries: readonly LedgerEntry[],
  nextEntry: LedgerEntry,
  reservations: readonly AskReservation[] = [],
  nowMs: number = Date.now()
): { entries: LedgerEntry[]; inserted: boolean } {
  if (!Number.isInteger(nextEntry.amountPaise) || nextEntry.amountPaise <= 0) {
    throw new Error('Entry amount must be a positive integer in paise');
  }

  const dup = entries.find(
    (e) =>
      e.idempotencyKey === nextEntry.idempotencyKey ||
      (nextEntry.refId && e.kind === nextEntry.kind && e.refId === nextEntry.refId && e.accountId === nextEntry.accountId)
  );
  if (dup) {
    return { entries: [...entries], inserted: false };
  }

  if (nextEntry.direction === 'debit') {
    const balances = computeBalances(entries, reservations, nextEntry.accountId, nowMs);
    if (balances.availablePaise < nextEntry.amountPaise) {
      throw new Error(
        `Insufficient balance: available ${formatPaiseInr(balances.availablePaise)}, needed ${formatPaiseInr(nextEntry.amountPaise)}`
      );
    }
  }

  return {
    entries: [nextEntry, ...entries],
    inserted: true,
  };
}

export interface WithdrawalValidationInput {
  amountPaise: number;
  availablePaise: number;
  withdrawals: readonly WithdrawalRecord[];
  method: PayoutMethod | null;
  nowMs?: number;
}

/**
 * Validate withdrawal amount against all configured limits and return a plain-English
 * error message if invalid, or null if valid.
 */
export function validateWithdrawalRequest(input: WithdrawalValidationInput): string | null {
  const nowMs = input.nowMs ?? Date.now();
  const amt = Math.trunc(input.amountPaise);

  if (!Number.isFinite(input.amountPaise) || amt <= 0) {
    return 'Enter an amount to withdraw.';
  }

  const inProgressCount = input.withdrawals.filter(
    (w) => w.status === 'requested' || w.status === 'processing'
  ).length;
  if (inProgressCount >= WALLET_CONFIG.maxInProgressWithdrawals) {
    return 'One withdrawal is already in progress. Wait for it to finish first.';
  }

  if (amt < WALLET_CONFIG.minWithdrawalPaise) {
    return `The least you can withdraw is Rs ${WALLET_CONFIG.minWithdrawalPaise / 100}.`;
  }

  if (amt > input.availablePaise) {
    return `The most you can withdraw is ${formatPaiseInr(input.availablePaise)}.`;
  }

  if (amt > WALLET_CONFIG.maxPerWithdrawalPaise) {
    return `The most you can withdraw at once is ${formatPaiseInr(WALLET_CONFIG.maxPerWithdrawalPaise)}.`;
  }

  // Rolling 24h daily limit
  const dayAgoMs = nowMs - 24 * 60 * 60 * 1000;
  const withdrawnLast24h = input.withdrawals
    .filter((w) => w.status !== 'failed' && Date.parse(w.createdAt) >= dayAgoMs)
    .reduce((sum, w) => sum + w.amountPaise, 0);

  if (withdrawnLast24h + amt > WALLET_CONFIG.maxDailyWithdrawalPaise) {
    const remaining = Math.max(0, WALLET_CONFIG.maxDailyWithdrawalPaise - withdrawnLast24h);
    return `You can withdraw up to ${formatPaiseInr(remaining)} more today.`;
  }

  if (!input.method) {
    return 'Choose where to send your money.';
  }

  if (!input.method.verified) {
    return 'Wait for this account to finish checking before withdrawing.';
  }

  // New payout method first-24h cap (Rs 1,000)
  const methodAgeMs = nowMs - Date.parse(input.method.createdAt);
  if (methodAgeMs < WALLET_CONFIG.newMethodCooldownMs) {
    const methodUsed24h = input.withdrawals
      .filter(
        (w) =>
          w.payoutMethodId === input.method!.id &&
          w.status !== 'failed' &&
          Date.parse(w.createdAt) >= dayAgoMs
      )
      .reduce((sum, w) => sum + w.amountPaise, 0);

    if (methodUsed24h + amt > WALLET_CONFIG.newMethodFirst24hCapPaise) {
      return `New accounts can withdraw up to ${formatPaiseInr(WALLET_CONFIG.newMethodFirst24hCapPaise)} in the first 24 hours.`;
    }
  }

  return null;
}

/**
 * Reserve estimated ask cost (price * acceptedKw * durationHours) from available balance.
 */
export function createAskReservation(
  entries: readonly LedgerEntry[],
  reservations: readonly AskReservation[],
  input: { askId: string; accountId: string; kw: number; durationMin: number; pricePerKwhRs: number },
  nowMs: number = Date.now()
): { reservations: AskReservation[]; reservation: AskReservation } {
  const existing = reservations.find((r) => r.askId === input.askId && !r.released);
  if (existing) {
    return { reservations: [...reservations], reservation: existing };
  }
  const estimatedKwh = (input.kw * input.durationMin) / 60;
  const reservedPaise = energyCostToPaise(estimatedKwh, input.pricePerKwhRs);
  const balances = computeBalances(entries, reservations, input.accountId, nowMs);
  if (balances.availablePaise < reservedPaise) {
    throw new Error('Add money to ask for energy');
  }
  const reservation: AskReservation = {
    id: `res_${input.askId}`,
    askId: input.askId,
    accountId: input.accountId,
    reservedPaise,
    released: false,
    createdAt: new Date(nowMs).toISOString(),
  };
  return {
    reservations: [reservation, ...reservations],
    reservation,
  };
}

/**
 * Release an ask reservation when the ask finishes, debiting only the actual delivered energy cost.
 */
export function completeAskAndReleaseReservation(
  entries: readonly LedgerEntry[],
  reservations: readonly AskReservation[],
  input: {
    askId: string;
    accountId: string;
    deliveredKwh: number;
    pricePerKwhRs: number;
    counterparty: string;
  },
  nowMs: number = Date.now()
): { entries: LedgerEntry[]; reservations: AskReservation[] } {
  const updatedReservations = reservations.map((r) =>
    r.askId === input.askId ? { ...r, released: true } : r
  );
  const actualPaise = energyCostToPaise(input.deliveredKwh, input.pricePerKwhRs);
  if (actualPaise <= 0) {
    return { entries: [...entries], reservations: updatedReservations };
  }
  const nowIso = new Date(nowMs).toISOString();
  const entry: LedgerEntry = {
    id: `ent_spend_${input.askId}`,
    accountId: input.accountId,
    direction: 'debit',
    amountPaise: actualPaise,
    kind: 'spend_neighbour',
    refType: 'ask',
    refId: input.askId,
    status: 'ready',
    createdAt: nowIso,
    availableAt: nowIso,
    note: `Paid ${input.counterparty} for energy`,
    idempotencyKey: `spend_ask_${input.askId}`,
    counterparty: input.counterparty,
    kwhDelivered: input.deliveredKwh,
    pricePerKwhRs: input.pricePerKwhRs,
    energyShareId: input.askId,
  };
  const { entries: nextEntries } = appendEntryIdempotent(entries, entry, updatedReservations, nowMs);
  return { entries: nextEntries, reservations: updatedReservations };
}

/**
 * Build an automatic reversal credit entry when a withdrawal fails.
 */
export function buildWithdrawalReversalEntry(
  withdrawal: WithdrawalRecord,
  nowMs: number = Date.now()
): LedgerEntry {
  const nowIso = new Date(nowMs).toISOString();
  return {
    id: `ent_rev_${withdrawal.id}`,
    accountId: withdrawal.accountId,
    direction: 'credit',
    amountPaise: withdrawal.amountPaise,
    kind: 'withdrawal_reversal',
    refType: 'withdrawal',
    refId: withdrawal.id,
    status: 'returned',
    createdAt: nowIso,
    availableAt: nowIso,
    note: `Returned from failed withdrawal to ${withdrawal.methodMasked}`,
    idempotencyKey: `reversal_${withdrawal.id}`,
    methodMasked: withdrawal.methodMasked,
  };
}

/**
 * Reconcile stored balances against recomputed balances from entries.
 */
export function reconcileBalances(
  entries: readonly LedgerEntry[],
  reservations: readonly AskReservation[],
  storedAvailablePaise: number,
  storedPendingPaise: number,
  accountId: string = 'home-main',
  nowMs: number = Date.now()
): ReconciliationResult {
  const computed = computeBalances(entries, reservations, accountId, nowMs);
  const diffPaise =
    computed.availablePaise - storedAvailablePaise + (computed.pendingPaise - storedPendingPaise);
  return {
    matches:
      computed.availablePaise === storedAvailablePaise &&
      computed.pendingPaise === storedPendingPaise,
    computedAvailablePaise: computed.availablePaise,
    computedPendingPaise: computed.pendingPaise,
    storedAvailablePaise,
    storedPendingPaise,
    diffPaise,
  };
}

/** Export ledger entries to RFC-4180 CSV with masked details only. */
export function entriesToCsv(entries: readonly LedgerEntry[]): string {
  const header = ['Date', 'Reference', 'Type', 'Description', 'Direction', 'Amount (INR)', 'Status', 'Energy (kWh)'];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = entries.map((e) => [
    esc(e.createdAt),
    esc(e.id),
    esc(e.kind),
    esc(e.note),
    esc(e.direction),
    esc((e.amountPaise / 100).toFixed(2)),
    esc(e.status),
    esc(e.kwhDelivered !== undefined ? e.kwhDelivered.toFixed(2) : ''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
