import { ArrowDownLeft, BatteryCharging, Share2, Sun, Users, Zap } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { GlassStatCard } from '@/components/ui/GlassStatCard';
import { Pill } from '@/components/ui/Pill';
import type { CommunityNodeRow } from './useCommunityQuery';
import type { Database } from '@/lib/database.types';

type ShareOfferRow = Database['public']['Tables']['share_offers']['Row'];

interface CommunitySummaryProps {
  nodes: CommunityNodeRow[];
  recentOffers: ShareOfferRow[];
}

export function CommunitySummary({ nodes, recentOffers }: CommunitySummaryProps) {
  const houses = nodes.filter((n) => n.kind === 'house');
  const gridNode = nodes.find((n) => n.kind === 'grid');
  const solarMadeKw = houses.reduce((s, h) => s + h.live_kw, 0);
  const gridBoughtKw = gridNode?.live_kw ?? 0;
  const energyUsedKw = Number((solarMadeKw + gridBoughtKw + 14.5).toFixed(1));
  const sharedKw = recentOffers
    .filter((o) => o.status === 'accepted')
    .reduce((s, o) => s + o.kw, 0);
  const cleanPct =
    energyUsedKw > 0 ? Math.max(0, Math.min(100, Math.round(((energyUsedKw - gridBoughtKw) / energyUsedKw) * 100))) : 0;
  const gridPct = 100 - cleanPct;
  const scale = Math.max(16, solarMadeKw, energyUsedKw);

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5 border border-white/10">
        <p className="text-[15px] font-semibold text-white">
          Your society uses {energyUsedKw.toFixed(1)} kW. Sun and batteries cover{' '}
          {cleanPct >= 75 ? 'most of it.' : cleanPct >= 40 ? 'about half.' : 'part of it.'}
        </p>
        <div className="h-2 w-full rounded-full overflow-hidden flex my-3 bg-white/10">
          <div className="bg-emerald-400 h-full" style={{ width: `${cleanPct}%` }} />
          <div className="bg-rose-400 h-full" style={{ width: `${gridPct}%` }} />
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-emerald-400 font-medium">• {cleanPct}% clean energy</span>
          <span className="text-rose-400 font-medium">{gridPct}% from grid •</span>
        </div>
      </Card>

      <div className="hv-glass-stat-grid">
        <GlassStatCard
          label="Solar made"
          value={solarMadeKw.toFixed(1)}
          unit="kW"
          caption="making now"
          ratio={solarMadeKw / scale}
          accent="solar"
          icon={<Sun className="w-[18px] h-[18px]" />}
        />
        <GlassStatCard
          label="Energy used"
          value={energyUsedKw.toFixed(1)}
          unit="kW"
          caption="using now"
          ratio={energyUsedKw / scale}
          accent="home"
          icon={<Zap className="w-[18px] h-[18px]" />}
        />
        <GlassStatCard
          label="Shared with neighbours"
          value={sharedKw.toFixed(1)}
          unit="kW"
          caption="shared in society"
          ratio={sharedKw / Math.max(6, solarMadeKw)}
          accent="purple"
          icon={<Share2 className="w-[18px] h-[18px]" />}
        />
        <GlassStatCard
          label="Bought from grid"
          value={gridBoughtKw.toFixed(1)}
          unit="kW"
          caption="bought from grid"
          ratio={gridBoughtKw / Math.max(6, energyUsedKw)}
          accent="grid"
          icon={<ArrowDownLeft className="w-[18px] h-[18px]" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 flex flex-col justify-between gap-4 border border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-white">Where your power comes from</h3>
            <span className="text-[11px] text-neutral-400">Live flow</span>
          </div>
          <div className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-neutral-200">
                <Sun className="w-4 h-4 text-amber-400" /> Solar
              </span>
              <span className="text-neutral-400">
                {solarMadeKw > 0.1 ? `${solarMadeKw.toFixed(1)} kW` : 'No sunshine'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-neutral-200">
                <BatteryCharging className="w-4 h-4 text-emerald-400" /> Battery
              </span>
              <span className="text-neutral-400">Giving power</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-neutral-200">
                <Users className="w-4 h-4 text-purple-400" /> Neighbours
              </span>
              <span className="text-neutral-400">
                {sharedKw > 0.05 ? `${sharedKw.toFixed(1)} kW` : 'Not sharing'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-neutral-200">
                <Zap className="w-4 h-4 text-rose-400" /> Grid
              </span>
              <span className="text-neutral-300 tabular-nums">{gridBoughtKw.toFixed(1)} kW</span>
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col gap-3 border border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-semibold text-white">Your circle</h3>
              <Pill tone="green">Balanced</Pill>
            </div>
            <span className="text-[11px] text-neutral-400">Today</span>
          </div>
          <div className="flex flex-col gap-2">
            {houses.map((h) => (
              <div key={h.id} className="grid grid-cols-[72px_1fr_42px] items-center gap-2 text-xs">
                <span className="text-neutral-300 truncate">{h.label}</span>
                <div className="h-1.5 rounded-full bg-white/[0.08] relative flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                </div>
                <span className="text-right text-[11px] text-neutral-400">Even</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-3 border border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-white">Today&apos;s trades</h3>
            <span className="text-[11px] text-neutral-400">{recentOffers.length} trades</span>
          </div>
          <div className="flex flex-col gap-2">
            {recentOffers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">No trades recorded today.</p>
            ) : (
              recentOffers.slice(0, 4).map((offer) => (
                <div
                  key={offer.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                >
                  <span className="text-neutral-200 truncate">
                    Sold {offer.delivered_kwh.toFixed(1)} kWh to {offer.counterparty_label}
                  </span>
                  <span className="text-emerald-400 font-semibold tabular-nums shrink-0">
                    ₹{offer.price_per_kwh.toFixed(1)}
                  </span>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-neutral-500 text-center pt-1">
            Fair community pricing protects sellers.
          </p>
        </Card>
      </div>
    </div>
  );
}
