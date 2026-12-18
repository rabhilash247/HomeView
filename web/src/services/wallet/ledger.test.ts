import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendEntryIdempotent,
  buildWithdrawalReversalEntry,
  completeAskAndReleaseReservation,
  computeBalances,
  createAskReservation,
  energyCostToPaise,
  entriesToCsv,
  formatPaiseInr,
  maskBankAccount,
  maskUpiId,
  reconcileBalances,
  settleMatureEntries,
  validateBankDetails,
  validateUpiId,
  validateWithdrawalRequest,
} from './ledger';
import { WALLET_CONFIG } from './config';
import type { AskReservation, LedgerEntry, PayoutMethod, WithdrawalRecord } from './types';

const NOW = Date.parse('2026-12-19T10:00:00.000Z');
const OLD_METHOD: PayoutMethod = {
  id: 'pm-1',
  type: 'upi',
  label: 'UPI',
  maskedDetail: 'ab***@upi',
  verified: true,
  createdAt: new Date(NOW - 48 * 3600 * 1000).toISOString(),
};

test('paise arithmetic and half-up rounding', () => {
  assert.equal(energyCostToPaise(1.0, 2.85), 285);
  assert.equal(energyCostToPaise(2.5, 3.95), 988); // 9.875 -> 9.88 half-up
  assert.equal(energyCostToPaise(500, 3.95), 197_500);
  assert.equal(energyCostToPaise(0.3333, 3.0), 100); // 0.9999 -> 1.00
});

test('en-IN currency formatting', () => {
  assert.equal(formatPaiseInr(12840), '₹128.40');
  assert.equal(formatPaiseInr(12345678), '₹1,23,456.78');
  assert.equal(formatPaiseInr(50000, true), '₹500');
});

test('balances from entries, settlement hold, and non-negative enforcement', () => {
  const readyEntry: LedgerEntry = {
    id: 'e1',
    accountId: 'home-main',
    direction: 'credit',
    amountPaise: 50_000,
    kind: 'earn_neighbour',
    refType: 'share',
    refId: 'share-1',
    status: 'ready',
    createdAt: new Date(NOW - 30 * 3600 * 1000).toISOString(),
    availableAt: new Date(NOW - 6 * 3600 * 1000).toISOString(),
    note: 'Earned from Rehan (House 2)',
    idempotencyKey: 'share-1',
  };
  const pendingEntry: LedgerEntry = {
    id: 'e2',
    accountId: 'home-main',
    direction: 'credit',
    amountPaise: 1210,
    kind: 'earn_ev',
    refType: 'ev_session',
    refId: 'ev-1',
    status: 'pending',
    createdAt: new Date(NOW - 1000).toISOString(),
    availableAt: new Date(NOW + WALLET_CONFIG.defaultSettlementHoldMs).toISOString(),
    note: 'EV Station Maple charged cars',
    idempotencyKey: 'ev-1',
  };

  const b1 = computeBalances([readyEntry, pendingEntry], [], 'home-main', NOW);
  assert.equal(b1.availablePaise, 50_000);
  assert.equal(b1.pendingPaise, 1210);

  // After 24h hold passes, pending moves to available
  const afterHoldMs = NOW + WALLET_CONFIG.defaultSettlementHoldMs + 1000;
  const settled = settleMatureEntries([readyEntry, pendingEntry], afterHoldMs);
  assert.equal(settled[1]?.status, 'ready');
  const b2 = computeBalances(settled, [], 'home-main', afterHoldMs);
  assert.equal(b2.availablePaise, 51_210);
  assert.equal(b2.pendingPaise, 0);

  // Debit larger than available throws (balance never goes below zero)
  assert.throws(() => {
    appendEntryIdempotent(
      [readyEntry],
      {
        ...readyEntry,
        id: 'e-over',
        direction: 'debit',
        amountPaise: 60_000,
        kind: 'withdrawal',
        refId: 'w-over',
        idempotencyKey: 'w-over',
      },
      [],
      NOW
    );
  });
});

test('idempotency: same source record or same idempotencyKey never counts twice', () => {
  const entry: LedgerEntry = {
    id: 'e1',
    accountId: 'home-main',
    direction: 'credit',
    amountPaise: 10_000,
    kind: 'earn_ev',
    refType: 'ev_session',
    refId: 'ev-sess-9',
    status: 'ready',
    createdAt: new Date(NOW).toISOString(),
    availableAt: new Date(NOW).toISOString(),
    note: 'EV Station Maple charged cars',
    idempotencyKey: 'ev-key-9',
  };
  const r1 = appendEntryIdempotent([], entry, [], NOW);
  assert.equal(r1.inserted, true);

  // Same idempotency key
  const r2 = appendEntryIdempotent(r1.entries, { ...entry, id: 'e2', refId: 'other' }, [], NOW);
  assert.equal(r2.inserted, false);
  assert.equal(r2.entries.length, 1);

  // Same kind + refId even with different key
  const r3 = appendEntryIdempotent(r1.entries, { ...entry, id: 'e3', idempotencyKey: 'diff-key' }, [], NOW);
  assert.equal(r3.inserted, false);
  assert.equal(r3.entries.length, 1);
});

test('withdrawal limits: min, max, daily, new-method 24h cap, and one in progress', () => {
  // Below min Rs 100
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 5_000,
      availablePaise: 100_000,
      withdrawals: [],
      method: OLD_METHOD,
      nowMs: NOW,
    }) ?? '',
    /least you can withdraw is Rs 100/
  );

  // Above available
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 20_000,
      availablePaise: 12_840,
      withdrawals: [],
      method: OLD_METHOD,
      nowMs: NOW,
    }) ?? '',
    /most you can withdraw/
  );

  // Above max per withdrawal Rs 10,000
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 1_200_000,
      availablePaise: 5_000_000,
      withdrawals: [],
      method: OLD_METHOD,
      nowMs: NOW,
    }) ?? '',
    /10,000/
  );

  // Daily cap Rs 25,000
  const priorToday: WithdrawalRecord[] = [
    {
      id: 'w1',
      accountId: 'home-main',
      payoutMethodId: OLD_METHOD.id,
      methodMasked: OLD_METHOD.maskedDetail,
      amountPaise: 2_000_000,
      feePaise: 0,
      status: 'sent',
      idempotencyKey: 'k1',
      createdAt: new Date(NOW - 2 * 3600 * 1000).toISOString(),
      updatedAt: new Date(NOW - 2 * 3600 * 1000).toISOString(),
      referenceCode: 'WD-1',
    },
  ];
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 600_000,
      availablePaise: 5_000_000,
      withdrawals: priorToday,
      method: OLD_METHOD,
      nowMs: NOW,
    }) ?? '',
    /more today/
  );

  // One in progress blocks a second
  const inFlight: WithdrawalRecord[] = [{ ...priorToday[0]!, id: 'w2', status: 'processing', amountPaise: 10_000 }];
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 10_000,
      availablePaise: 100_000,
      withdrawals: inFlight,
      method: OLD_METHOD,
      nowMs: NOW,
    }) ?? '',
    /already in progress/
  );

  // New method (<24h) capped at Rs 1,000
  const newMethod: PayoutMethod = {
    ...OLD_METHOD,
    id: 'pm-new',
    createdAt: new Date(NOW - 60 * 1000).toISOString(),
  };
  assert.match(
    validateWithdrawalRequest({
      amountPaise: 150_000,
      availablePaise: 500_000,
      withdrawals: [],
      method: newMethod,
      nowMs: NOW,
    }) ?? '',
    /first 24 hours/
  );
  assert.equal(
    validateWithdrawalRequest({
      amountPaise: 100_000,
      availablePaise: 500_000,
      withdrawals: [],
      method: newMethod,
      nowMs: NOW,
    }),
    null
  );
});

test('ask reservation holds estimated cost and releases unused amount on completion', () => {
  const seed: LedgerEntry[] = [
    {
      id: 'top1',
      accountId: 'home-main',
      direction: 'credit',
      amountPaise: 50_000, // Rs 500
      kind: 'topup',
      refType: 'topup',
      refId: 'top1',
      status: 'ready',
      createdAt: new Date(NOW).toISOString(),
      availableAt: new Date(NOW).toISOString(),
      note: 'Money added',
      idempotencyKey: 'top1',
    },
  ];

  // Reserve 2 kW * 60 min * Rs 3.00 = Rs 6.00 (600 paise)
  const { reservations } = createAskReservation(
    seed,
    [],
    { askId: 'ask-1', accountId: 'home-main', kw: 2.0, durationMin: 60, pricePerKwhRs: 3.0 },
    NOW
  );
  assert.equal(computeBalances(seed, reservations, 'home-main', NOW).availablePaise, 49_400);

  // Only 1.0 kWh was actually delivered -> debit Rs 3.00 (300 paise), release remaining Rs 3.00
  const done = completeAskAndReleaseReservation(
    seed,
    reservations,
    { askId: 'ask-1', accountId: 'home-main', deliveredKwh: 1.0, pricePerKwhRs: 3.0, counterparty: 'Rehan' },
    NOW
  );
  assert.equal(computeBalances(done.entries, done.reservations, 'home-main', NOW).availablePaise, 49_700);
});

test('withdrawal failure reversal, reconciliation, CSV, and masking', () => {
  const w: WithdrawalRecord = {
    id: 'wd-fail-1',
    accountId: 'home-main',
    payoutMethodId: 'pm-1',
    methodMasked: 'ab***@upi',
    amountPaise: 50_000,
    feePaise: 0,
    status: 'failed',
    idempotencyKey: 'k-fail',
    createdAt: new Date(NOW).toISOString(),
    updatedAt: new Date(NOW).toISOString(),
    referenceCode: 'WD-FAIL',
  };
  const credit: LedgerEntry = {
    id: 'c1',
    accountId: 'home-main',
    direction: 'credit',
    amountPaise: 60_000,
    kind: 'topup',
    refType: 'topup',
    refId: 'c1',
    status: 'ready',
    createdAt: new Date(NOW).toISOString(),
    availableAt: new Date(NOW).toISOString(),
    note: 'Money added',
    idempotencyKey: 'c1',
  };
  const debit: LedgerEntry = {
    id: 'd1',
    accountId: 'home-main',
    direction: 'debit',
    amountPaise: 50_000,
    kind: 'withdrawal',
    refType: 'withdrawal',
    refId: w.id,
    status: 'processing',
    createdAt: new Date(NOW).toISOString(),
    availableAt: new Date(NOW).toISOString(),
    note: 'Withdrawn to ab***@upi',
    idempotencyKey: 'd1',
  };
  const rev = buildWithdrawalReversalEntry(w, NOW);
  const all = [rev, debit, credit];
  const bal = computeBalances(all, [] as AskReservation[], 'home-main', NOW);
  assert.equal(bal.availablePaise, 60_000);

  const rec = reconcileBalances(all, [], bal.availablePaise, bal.pendingPaise, 'home-main', NOW);
  assert.equal(rec.matches, true);
  assert.equal(rec.diffPaise, 0);

  const csv = entriesToCsv(all);
  assert.match(csv, /Date,Reference,Type,Description,Direction,Amount \(INR\),Status/);
  assert.match(csv, /500\.00/);

  assert.equal(maskUpiId('abhilash@okaxis'), 'ab***@okaxis');
  assert.equal(maskBankAccount('HDFC0001234', '123456784821'), 'HDFC ••• 4821');
  assert.equal(validateUpiId('test@demo'), null);
  assert.notEqual(validateUpiId('bad-upi'), null);
  assert.equal(
    validateBankDetails({
      holderName: 'Abhilash',
      accountNumber: '123456784821',
      confirmAccountNumber: '123456784821',
      ifsc: 'HDFC0001234',
    }),
    null
  );
});
