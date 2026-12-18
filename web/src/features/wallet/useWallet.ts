import { useCallback, useEffect, useState } from 'react';
import {
  getWalletService,
  type LedgerEntry,
  type PayoutMethod,
  type TransactionFilter,
  type WalletBalances,
  type WithdrawalRecord,
} from '@/services/wallet';

const EMPTY_BALANCES: WalletBalances = {
  availablePaise: 0,
  pendingPaise: 0,
  reservedPaise: 0,
  earnedTodayPaise: 0,
  earnedMonthPaise: 0,
  spentMonthPaise: 0,
  withdrawnMonthPaise: 0,
  nextReadyAt: null,
};

export function useWallet(filter: TransactionFilter = 'all', pageLimit = 10) {
  const service = getWalletService();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balances, setBalances] = useState<WalletBalances>(EMPTY_BALANCES);
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [methods, setMethods] = useState<PayoutMethod[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const refresh = useCallback(async () => {
    try {
      const [bal, txRes, pmList, wdList] = await Promise.all([
        service.getBalances(),
        service.listTransactions(filter, pageLimit, 0),
        service.listPayoutMethods(),
        service.listWithdrawals(),
      ]);
      setBalances(bal);
      setTransactions(txRes.items);
      setHasMore(txRes.hasMore);
      setMethods(pmList);
      setWithdrawals(wdList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your wallet.');
    } finally {
      setLoading(false);
    }
  }, [service, filter, pageLimit]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Subscribe to service mutations
  useEffect(() => {
    if (!service.subscribe) return;
    return service.subscribe(() => {
      void refresh();
    });
  }, [service, refresh]);

  // Online / offline listener
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Poll every 2s while a withdrawal is in progress; otherwise refresh every 15s while visible
  const hasInProgressWithdrawal = withdrawals.some(
    (w) => w.status === 'requested' || w.status === 'processing'
  );

  useEffect(() => {
    const intervalMs = hasInProgressWithdrawal ? 2000 : 15000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refresh();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [hasInProgressWithdrawal, refresh]);

  return {
    service,
    mode: service.mode,
    loading,
    error,
    isOffline,
    balances,
    transactions,
    hasMore,
    methods,
    withdrawals,
    hasInProgressWithdrawal,
    refresh,
  };
}
