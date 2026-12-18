import type {
  LedgerEntry,
  PayoutMethod,
  WalletBalances,
  WithdrawalRecord,
} from './types';
import type {
  AddPayoutMethodInput,
  RequestWithdrawalInput,
  TransactionFilter,
  WalletService,
} from './walletService';

/**
 * HTTP client for the Python Wallet API (`server/wallet/`), active when `VITE_WALLET_MODE=api`.
 */
export class ApiWalletService implements WalletService {
  readonly mode = 'api' as const;
  private baseUrl: string;

  constructor(baseUrl = '/api/wallet') {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error((body as { detail?: string; error?: string }).detail ?? (body as { error?: string }).error ?? `Request failed (${res.status})`);
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  async getBalances(): Promise<WalletBalances> {
    return this.request<WalletBalances>('');
  }

  async listTransactions(
    filter: TransactionFilter = 'all',
    limit = 10,
    offset = 0
  ): Promise<{ items: LedgerEntry[]; total: number; hasMore: boolean }> {
    const qs = new URLSearchParams({
      filter,
      limit: String(limit),
      cursor: String(offset),
    });
    return this.request(`/transactions?${qs.toString()}`);
  }

  async listPayoutMethods(): Promise<PayoutMethod[]> {
    const res = await this.request<{ items: PayoutMethod[] }>('/payout-methods');
    return res.items;
  }

  async addPayoutMethod(input: AddPayoutMethodInput): Promise<PayoutMethod> {
    return this.request<PayoutMethod>('/payout-methods', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async removePayoutMethod(id: string): Promise<void> {
    await this.request<void>(`/payout-methods/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async topUp(amountPaise: number, idempotencyKey?: string): Promise<LedgerEntry> {
    return this.request<LedgerEntry>('/topup', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify({ amountPaise }),
    });
  }

  async requestWithdrawal(input: RequestWithdrawalInput): Promise<WithdrawalRecord> {
    return this.request<WithdrawalRecord>('/withdrawals', {
      method: 'POST',
      headers: { 'Idempotency-Key': input.idempotencyKey },
      body: JSON.stringify({
        amountPaise: input.amountPaise,
        payoutMethodId: input.payoutMethodId,
        otpCode: input.otpCode,
      }),
    });
  }

  async getWithdrawal(id: string): Promise<WithdrawalRecord | null> {
    return this.request<WithdrawalRecord>(`/withdrawals/${encodeURIComponent(id)}`);
  }

  async listWithdrawals(): Promise<WithdrawalRecord[]> {
    const res = await this.request<{ items: WithdrawalRecord[] }>('/withdrawals');
    return res.items;
  }

  async exportCsv(): Promise<string> {
    const res = await fetch(`${this.baseUrl}/export.csv`, { credentials: 'include' });
    if (!res.ok) throw new Error('Could not export CSV');
    return res.text();
  }

  async settleNow(): Promise<WalletBalances> {
    return this.getBalances();
  }
}
