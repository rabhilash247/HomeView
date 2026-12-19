import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { GlassStatCard } from '@/components/ui/GlassStatCard';
import { Toast } from '@/components/ui/Toast';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { DateChip } from '@/app/DateChip';
import { useLanguage } from '@/lib/i18n';
import { useHomeQuery } from '@/features/settings/useHomeQuery';
import { useHomeFlow } from '@/features/home-flow/useHomeFlow';
import { useEnergyShare } from '@/features/energy-share/useEnergyShare';
import {
  WALLET_CONFIG,
  formatPaiseInr,
  type TransactionFilter,
} from '@/services/wallet';
import { useWallet } from './useWallet';
import { WithdrawFlowCard } from './WithdrawFlowCard';
import { PayoutMethodsCard } from './PayoutMethodsCard';
import { TransactionsCard } from './TransactionsCard';

function CardFallback({ label }: { label: string }) {
  return (
    <Card variant="surface" className="p-5 border border-white/10 text-xs text-neutral-400">
      Could not display {label}. Refresh the page to try again.
    </Card>
  );
}

export function WalletPage() {
  const { t } = useLanguage();
  const { data: home } = useHomeQuery();
  const { neighboursQuery } = useHomeFlow(home?.id);
  const { offersQuery, requestsQuery } = useEnergyShare(home?.id);
  const neighbours = neighboursQuery.data ?? [];
  const [filter, setFilter] = useState<TransactionFilter>('all');
  const [pageLimit, setPageLimit] = useState(10);
  const wallet = useWallet(filter, pageLimit);

  useEffect(() => {
    const offers = offersQuery.data;
    const requests = requestsQuery.data;
    if (!offers && !requests) return;
    void wallet.service.syncFromAppShares?.(offers ?? [], requests ?? []);
  }, [offersQuery.data, requestsQuery.data, wallet.service]);

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [showPendingInfo, setShowPendingInfo] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 4000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const canWithdraw =
    !wallet.isOffline && wallet.balances.availablePaise >= WALLET_CONFIG.minWithdrawalPaise;

  const nextReadyText = wallet.balances.nextReadyAt
    ? new Date(wallet.balances.nextReadyAt).toLocaleString('en-IN', {
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'tomorrow 10:00 AM';

  const maxMonthlyTile = Math.max(
    1,
    wallet.balances.earnedMonthPaise,
    wallet.balances.spentMonthPaise,
    wallet.balances.withdrawnMonthPaise
  );

  return (
    <ErrorBoundary fallback={() => <div className="p-6"><CardFallback label="Wallet" /></div>}>
      <div className="max-w-[1200px] mx-auto p-4 md:p-6 lg:p-7 pb-24 flex flex-col gap-5">
        {/* 3.1 Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">{t('wallet.title')}</h1>
            <p className="text-xs text-neutral-400 mt-0.5">{t('wallet.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <DateChip />
          </div>
        </header>

        {/* Offline banner */}
        {wallet.isOffline && (
          <div
            role="status"
            className="px-4 py-3 rounded-2xl bg-[#ffb020]/15 border border-[#ffb020]/30 text-xs text-[#ffb020] flex items-center gap-2"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t('wallet.offline')}</span>
          </div>
        )}

        {/* Loading skeleton */}
        {wallet.loading ? (
          <div className="flex flex-col gap-5 animate-pulse" aria-busy="true">
            <div className="h-52 rounded-2xl bg-white/[0.04] border border-white/10" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-24 rounded-2xl bg-white/[0.04] border border-white/10" />
              <div className="h-24 rounded-2xl bg-white/[0.04] border border-white/10" />
              <div className="h-24 rounded-2xl bg-white/[0.04] border border-white/10" />
            </div>
          </div>
        ) : (
          <>
            {/* 3.2 Hero Balance Card */}
            <ErrorBoundary fallback={() => <CardFallback label="Balance" />}>
              <Card variant="surface" className="p-6 md:p-7 border border-white/10 flex flex-col gap-5">
                <div>
                  <p className="text-xs font-medium text-neutral-400">{t('wallet.readyToWithdraw')}</p>
                  <p className="text-5xl font-medium text-white tracking-tight tabular-nums mt-1.5">
                    {formatPaiseInr(wallet.balances.availablePaise)}
                  </p>

                  {wallet.balances.pendingPaise > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#ffb020]" aria-hidden="true" />
                        <span>
                          {t('wallet.comingSoon')}{' '}
                          <strong className="text-white tabular-nums">
                            {formatPaiseInr(wallet.balances.pendingPaise)}
                          </strong>{' '}
                          (ready by {nextReadyText})
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label="Why money is coming soon"
                        aria-expanded={showPendingInfo}
                        onClick={() => setShowPendingInfo((v) => !v)}
                        className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {showPendingInfo && (
                    <p className="text-[11.5px] text-neutral-400 mt-1">
                      New earnings take about a day to become ready.
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canWithdraw}
                    onClick={() => {
                      setWithdrawOpen((v) => !v);
                    }}
                    className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {t('wallet.withdrawBtn')}
                  </button>
                </div>

                {!canWithdraw && !wallet.isOffline && (
                  <p className="text-xs text-[#ffb020]">
                    {t('wallet.minWithdrawHint')}
                  </p>
                )}

                <p className="text-xs text-neutral-400">
                  {t('wallet.earnedToday', {
                    amount: formatPaiseInr(wallet.balances.earnedTodayPaise),
                  })}
                </p>
              </Card>
            </ErrorBoundary>

            {/* 3.4 Inline 3-Step Withdraw Card */}
            {withdrawOpen && (
              <ErrorBoundary fallback={() => <CardFallback label="Withdraw" />}>
                <WithdrawFlowCard
                  service={wallet.service}
                  availablePaise={wallet.balances.availablePaise}
                  methods={wallet.methods}
                  withdrawals={wallet.withdrawals}
                  isOffline={wallet.isOffline}
                  onClose={() => setWithdrawOpen(false)}
                  onToast={showToast}
                />
              </ErrorBoundary>
            )}

            {/* 3.3 Three Small Glass Stat Tiles */}
            <ErrorBoundary fallback={() => <CardFallback label="Monthly summary" />}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <GlassStatCard
                  label={t('wallet.earnedMonth')}
                  value={formatPaiseInr(wallet.balances.earnedMonthPaise)}
                  ratio={wallet.balances.earnedMonthPaise / maxMonthlyTile}
                  accent="battery"
                  icon={<TrendingUp className="w-[18px] h-[18px]" />}
                />
                <GlassStatCard
                  label={t('wallet.spentMonth')}
                  value={formatPaiseInr(wallet.balances.spentMonthPaise)}
                  ratio={wallet.balances.spentMonthPaise / maxMonthlyTile}
                  accent="home"
                  icon={<ArrowDownLeft className="w-[18px] h-[18px]" />}
                />
                <GlassStatCard
                  label={t('wallet.withdrawnMonth')}
                  value={formatPaiseInr(wallet.balances.withdrawnMonthPaise)}
                  ratio={wallet.balances.withdrawnMonthPaise / maxMonthlyTile}
                  accent="sent"
                  icon={<ArrowUpRight className="w-[18px] h-[18px]" />}
                />
              </div>
            </ErrorBoundary>

            {/* 3.5 Where I get paid */}
            <ErrorBoundary fallback={() => <CardFallback label="Where I get paid" />}>
              <PayoutMethodsCard
                service={wallet.service}
                methods={wallet.methods}
                onToast={showToast}
              />
            </ErrorBoundary>

            {/* 3.6 Transactions */}
            <ErrorBoundary fallback={() => <CardFallback label="Transactions" />}>
              <TransactionsCard
                service={wallet.service}
                entries={wallet.transactions}
                neighbours={neighbours}
                filter={filter}
                hasMore={wallet.hasMore}
                onChangeFilter={(f) => {
                  setFilter(f);
                  setPageLimit(10);
                }}
                onShowMore={() => setPageLimit((n) => n + 10)}
                onToast={showToast}
              />
            </ErrorBoundary>

            {/* 3.7 Footer notes */}
            <footer className="flex flex-col gap-3 pt-1">
              <p className="text-[12px] text-neutral-500 leading-relaxed">
                Earnings can take about a day to become ready. Sharing and selling depend on your
                electricity company and state rules. Earnings may be taxable; please check with your
                tax adviser.
              </p>
            </footer>
          </>
        )}

        <Toast message={toastMsg} />
      </div>
    </ErrorBoundary>
  );
}
