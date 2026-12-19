import { ArrowDownLeft, Share2, Sun, Zap } from 'lucide-react';
import { GlassStatCard } from '@/components/ui/GlassStatCard';
import { useLanguage } from '@/lib/i18n';
import type { CommunityNodeRow } from '@/features/community/useCommunityQuery';
import type { ShareOfferRow } from './useEnergyShare';

interface CommunityStatCardsProps {
  nodes: CommunityNodeRow[];
  offers: ShareOfferRow[];
}

/** Society-wide live stats: Solar made, Energy used, Shared with neighbours, Bought from grid. */
export function CommunityStatCards({ nodes, offers }: CommunityStatCardsProps) {
  const { t } = useLanguage();
  const solarMadeKw = nodes
    .filter((n) => n.kind === 'house')
    .reduce((s, h) => s + h.live_kw, 0);
  const gridBoughtKw = nodes.find((n) => n.kind === 'grid')?.live_kw ?? 0;
  const energyUsedKw = Number((solarMadeKw + gridBoughtKw + 14.5).toFixed(1));
  const sharedKw = offers
    .filter((o) => o.status === 'accepted')
    .reduce((s, o) => s + o.kw, 0);
  const scale = Math.max(16, solarMadeKw, energyUsedKw);

  return (
    <div className="hv-glass-stat-grid">
      <GlassStatCard
        label={t('share.solarMade')}
        value={solarMadeKw.toFixed(1)}
        unit="kW"
        caption="making now"
        ratio={solarMadeKw / scale}
        accent="solar"
        icon={<Sun className="w-[18px] h-[18px]" />}
      />
      <GlassStatCard
        label={t('share.energyUsed')}
        value={energyUsedKw.toFixed(1)}
        unit="kW"
        caption="using now"
        ratio={energyUsedKw / scale}
        accent="home"
        icon={<Zap className="w-[18px] h-[18px]" />}
      />
      <GlassStatCard
        label={t('share.sharedNeighbours')}
        value={sharedKw.toFixed(1)}
        unit="kW"
        caption="shared in society"
        ratio={sharedKw / Math.max(6, solarMadeKw)}
        accent="purple"
        icon={<Share2 className="w-[18px] h-[18px]" />}
      />
      <GlassStatCard
        label={t('share.boughtGrid')}
        value={gridBoughtKw.toFixed(1)}
        unit="kW"
        caption="bought from grid"
        ratio={gridBoughtKw / Math.max(6, energyUsedKw)}
        accent="grid"
        icon={<ArrowDownLeft className="w-[18px] h-[18px]" />}
      />
    </div>
  );
}
