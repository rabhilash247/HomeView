export type LedgerDirection = 'credit' | 'debit';

export type LedgerEntryKind =
  | 'earn_neighbour'
  | 'earn_ev'
  | 'spend_neighbour'
  | 'topup'
  | 'withdrawal'
  | 'withdrawal_reversal'
  | 'adjustment'
  | 'fee';

export type LedgerEntryStatus =
  | 'ready'
  | 'pending'
  | 'processing'
  | 'sent'
  | 'failed'
  | 'returned';

export interface LedgerEntry {
  id: string;
  accountId: string;
  direction: LedgerDirection;
  /** Strictly positive integer paise (Rs 1.00 = 100) */
  amountPaise: number;
  kind: LedgerEntryKind;
  refType: string;
  refId: string;
  status: LedgerEntryStatus;
  createdAt: string;
  /** ISO timestamp when pending earning becomes available */
  availableAt: string;
  note: string;
  idempotencyKey: string;
  /** Optional metadata for inline receipt view */
  counterparty?: string;
  kwhDelivered?: number;
  pricePerKwhRs?: number;
  methodMasked?: string;
  energyShareId?: string;
}

export interface AskReservation {
  id: string;
  askId: string;
  accountId: string;
  reservedPaise: number;
  released: boolean;
  createdAt: string;
}

export type PayoutMethodType = 'upi' | 'bank';

export interface PayoutMethod {
  id: string;
  type: PayoutMethodType;
  label: string; // e.g. "UPI" or "HDFC Bank"
  /** Strictly masked value e.g. "ab***@upi" or "HDFC ••• 4821" */
  maskedDetail: string;
  verified: boolean;
  createdAt: string;
}

export type WithdrawalStatus = 'requested' | 'processing' | 'sent' | 'failed';

export interface WithdrawalRecord {
  id: string;
  accountId: string;
  payoutMethodId: string;
  methodMasked: string;
  amountPaise: number;
  feePaise: number;
  status: WithdrawalStatus;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  failureReason?: string;
  referenceCode: string;
}

export interface WalletBalances {
  availablePaise: number;
  pendingPaise: number;
  reservedPaise: number;
  earnedTodayPaise: number;
  earnedMonthPaise: number;
  spentMonthPaise: number;
  withdrawnMonthPaise: number;
  nextReadyAt: string | null;
}

export interface ReconciliationResult {
  matches: boolean;
  computedAvailablePaise: number;
  computedPendingPaise: number;
  storedAvailablePaise: number;
  storedPendingPaise: number;
  diffPaise: number;
}
