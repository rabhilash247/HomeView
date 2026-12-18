import type {
  LedgerEntry,
  PayoutMethod,
  WalletBalances,
  WithdrawalRecord,
} from './types';

export type TransactionFilter = 'all' | 'earned' | 'spent' | 'withdrawals';

export interface AddPayoutMethodInput {
  type: 'upi' | 'bank';
  upiId?: string;
  holderName?: string;
  accountNumber?: string;
  confirmAccountNumber?: string;
  ifsc?: string;
  otpCode: string;
}

export interface RequestWithdrawalInput {
  amountPaise: number;
  payoutMethodId: string;
  otpCode: string;
  idempotencyKey: string;
}

export interface AppShareOfferSync {
  id: string;
  counterparty_label: string;
  price_per_kwh: number;
  status: string;
  delivered_kwh: number;
  earned_rs: number;
  created_at: string;
}

export interface AppShareRequestSync {
  id: string;
  counterparty_label: string;
  direction: 'incoming' | 'outgoing';
  price_per_kwh: number;
  status: string;
  delivered_kwh: number;
  paid_rs: number;
  created_at: string;
}

export interface WalletService {
  readonly mode: 'sandbox' | 'api';
  getBalances(): Promise<WalletBalances>;
  listTransactions(filter?: TransactionFilter, limit?: number, offset?: number): Promise<{
    items: LedgerEntry[];
    total: number;
    hasMore: boolean;
  }>;
  listPayoutMethods(): Promise<PayoutMethod[]>;
  addPayoutMethod(input: AddPayoutMethodInput): Promise<PayoutMethod>;
  removePayoutMethod(id: string): Promise<void>;
  topUp(amountPaise: number, idempotencyKey?: string): Promise<LedgerEntry>;
  requestWithdrawal(input: RequestWithdrawalInput): Promise<WithdrawalRecord>;
  getWithdrawal(id: string): Promise<WithdrawalRecord | null>;
  listWithdrawals(): Promise<WithdrawalRecord[]>;
  exportCsv(): Promise<string>;
  /** Sync wallet ledger entries from the app's real Energy Share offers & requests */
  syncFromAppShares?(offers: readonly AppShareOfferSync[], requests: readonly AppShareRequestSync[]): Promise<void>;
  /** Sandbox-only helpers */
  settleNow(): Promise<WalletBalances>;
  setNextPayoutFail?(shouldFail: boolean): void;
  getNextPayoutFail?(): boolean;
  setFastSettlement?(fast: boolean): void;
  getFastSettlement?(): boolean;
  /** Subscribe to live balance/transaction changes */
  subscribe?(listener: () => void): () => void;
}
