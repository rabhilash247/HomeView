import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, HelpCircle, Wallet } from 'lucide-react';
import { formatPaiseInr, getWalletService } from '@/services/wallet';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { DateChip } from '@/app/DateChip';
import { useLanguage } from '@/lib/i18n';
import { useHomeQuery } from '@/features/settings/useHomeQuery';
import { useHomeFlow } from '@/features/home-flow/useHomeFlow';
import { useCommunityQuery } from '@/features/community/useCommunityQuery';
import { Colony3DCard, type ActiveCommunityFlow } from '@/features/community/Colony3DCard';
import { computeMaxGiveableKw } from '@/lib/energyMath';
import { useEnergyShare } from './useEnergyShare';
import { AutoSharingCard } from './AutoSharingCard';
import { CommunityStatCards } from './CommunityStatCards';
import { ShareFormCard } from './ShareFormCard';
import { AskEnergyCard } from './AskEnergyCard';
import { SharingHistoryCard } from './SharingHistoryCard';
import { EnergyShareHelpModal, type HelpModalView } from './EnergyShareHelpModal';

export function EnergySharePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [helpView, setHelpView] = useState<HelpModalView>(null);
  const [walletAvailablePaise, setWalletAvailablePaise] = useState<number | null>(null);
  const walletService = getWalletService();

  useEffect(() => {
    let active = true;
    const load = () => {
      walletService
        .getBalances()
        .then((b) => {
          if (active) setWalletAvailablePaise(b.availablePaise);
        })
        .catch(() => {
          // ignore
        });
    };
    load();
    const unsub = walletService.subscribe?.(load);
    return () => {
      active = false;
      unsub?.();
    };
  }, [walletService]);
  const { data: home } = useHomeQuery();
  const {
    readingsQuery,
    settingsQuery,
    neighboursQuery,
    updateSettingsMutation,
    toggleLocalFavourite,
  } = useHomeFlow(home?.id);
  const { nodesQuery } = useCommunityQuery(home?.id);
  const {
    offersQuery,
    requestsQuery,
    createOfferMutation,
    cancelOfferMutation,
    createRequestMutation,
    updateRequestStatusMutation,
    toggleFavouriteMutation,
  } = useEnergyShare(home?.id, toggleLocalFavourite);

  const readings = readingsQuery.data ?? [];
  const latest = readings[readings.length - 1] ?? null;
  const solarKw = latest && latest.solar_kw > 0.1 ? latest.solar_kw : 5.2;
  const homeKw = latest && latest.home_kw > 0.1 ? latest.home_kw : 1.4;
  const batteryPercent = latest?.battery_percent ?? 78;
  const batteryKw = latest && latest.battery_kw > 0.1 ? latest.battery_kw : 3.5;
  const evKw = latest && latest.ev_kw > 0.05 ? latest.ev_kw : 0.3;

  const nodes = nodesQuery.data ?? [];
  const evStations = nodes.filter((n) => n.kind === 'ev_station');
  const settings = settingsQuery.data;
  const neighbours = neighboursQuery.data ?? [];
  const offers = offersQuery.data ?? [];
  const requests = requestsQuery.data ?? [];

  useEffect(() => {
    if (!offersQuery.data && !requestsQuery.data) return;
    void walletService.syncFromAppShares?.(offersQuery.data ?? [], requestsQuery.data ?? []);
  }, [offersQuery.data, requestsQuery.data, walletService]);

  const maxGiveableKw = computeMaxGiveableKw({
    solarKw,
    homeKw,
    batteryPercent,
    reservePercent: settings?.battery_reserve_percent ?? 25,
    batteryCapacityKwh: home?.battery_capacity_kwh ?? 10,
  });

  const activeFlows: ActiveCommunityFlow[] = offers
    .filter((o) => o.status === 'accepted')
    .map((o) => ({
      id: o.id,
      fromNodeKey: 'house-3',
      toNodeKey: 'ev-maple',
      kw: o.kw,
      kind: 'sharing',
      label: `My House is sharing ${o.kw.toFixed(1)} kW with ${o.counterparty_label}`,
    }));

  return (
    <div className="max-w-[1200px] mx-auto p-4 md:p-6 lg:p-7 pb-24 flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">{t('share.title')}</h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            {home ? `${home.area}, ${home.city}` : t('share.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/wallet')}
            className="h-[46px] px-3.5 rounded-2xl glass-panel border border-white/10 inline-flex items-center gap-2 text-xs font-medium text-neutral-100 hover:border-white/25 hover:bg-white/[0.08] transition-colors cursor-pointer tabular-nums"
          >
            <Wallet className="w-4 h-4 text-[#34c759]" />
            <span>
              {t('share.walletChip')}{' '}
              {walletAvailablePaise !== null
                ? formatPaiseInr(walletAvailablePaise)
                : '—'}
            </span>
          </button>
          <DateChip />
          <button
            type="button"
            onClick={() => setHelpView('overview')}
            aria-label="How Energy Share works"
            title="How Energy Share works"
            className="w-[46px] h-[46px] rounded-2xl glass-panel border border-white/10 flex items-center justify-center text-neutral-300 hover:text-white hover:border-white/25 hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      <CommunityStatCards nodes={nodes} offers={offers} />

      <Card className="px-4 py-3 flex items-center justify-between gap-3 border border-white/10">
        <span className="text-xs text-neutral-200">
          {batteryKw > 0.05
            ? `Your extra ${batteryKw.toFixed(1)} kW is charging your battery.`
            : 'Your home energy balance is steady.'}
        </span>
        <Pill tone="green">
          <ArrowUpRight className="w-3 h-3" />
          {solarKw > homeKw ? 'Sending extra' : 'Balanced'}
        </Pill>
      </Card>

      <Colony3DCard nodes={nodes} neighbours={neighbours} flows={activeFlows} />

      <AutoSharingCard
        settings={settings}
        batteryPercent={batteryPercent}
        batteryKw={batteryKw}
        evKw={evKw}
        evStations={evStations}
        onUpdate={(patch) => updateSettingsMutation.mutate(patch)}
      />

      <ShareFormCard
        homeId={home?.id}
        neighbours={neighbours}
        maxGiveableKw={maxGiveableKw}
        offers={offers}
        requests={requests}
        settings={settings}
        onToggleFavourite={(id, is_favourite) =>
          toggleFavouriteMutation.mutate({ id, is_favourite })
        }
        onCreateOffer={(payload) => createOfferMutation.mutate(payload)}
        onCancelOffer={(id) => cancelOfferMutation.mutate(id)}
        onRespondRequest={(id, status) => updateRequestStatusMutation.mutate({ id, status })}
        onUpdateSettings={(patch) => updateSettingsMutation.mutate(patch)}
      />

      <AskEnergyCard
        homeId={home?.id}
        neighbours={neighbours}
        solarKw={solarKw}
        homeKw={homeKw}
        walletAvailablePaise={walletAvailablePaise}
        walletIsSandbox={walletService.mode === 'sandbox'}
        onAskEnergy={(payload) => createRequestMutation.mutate(payload)}
      />

      <SharingHistoryCard offers={offers} requests={requests} />

      <EnergyShareHelpModal
        view={helpView}
        onChangeView={setHelpView}
        batteryKw={batteryKw}
        neighboursKw={latest && latest.neighbours_kw > 0 ? latest.neighbours_kw : evKw}
        exportKw={latest?.export_kw ?? 0}
      />
    </div>
  );
}
