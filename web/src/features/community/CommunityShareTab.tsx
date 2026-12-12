import { Sun } from 'lucide-react';
import { Pill } from '@/components/ui/Pill';
import { useCommunityQuery } from './useCommunityQuery';
import { Colony3DCard, type ActiveCommunityFlow } from './Colony3DCard';
import { CommunitySummary } from './CommunitySummary';
import type { Database } from '@/lib/database.types';

type ShareOfferRow = Database['public']['Tables']['share_offers']['Row'];

interface CommunityShareTabProps {
  homeId: string | undefined;
  recentOffers: ShareOfferRow[];
}

export function CommunityShareTab({ homeId, recentOffers }: CommunityShareTabProps) {
  const { layoutQuery, nodesQuery } = useCommunityQuery(homeId);
  const layout = layoutQuery.data;
  const nodes = nodesQuery.data ?? [];

  const activeFlows: ActiveCommunityFlow[] = recentOffers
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
    <div className="flex flex-col gap-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Sun className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-white tracking-tight">Community Share</h2>
            <Pill tone="green" dot>
              Healthy
            </Pill>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            {layout
              ? `${layout.name}, ${layout.city} · ${layout.houses_count} Houses · ${layout.ev_stations_count} EV Stations · ${layout.grids_count} Grid`
              : 'Connect Supabase to load your community layout'}
          </p>
        </div>
      </div>

      <Colony3DCard mode="full" nodes={nodes} flows={activeFlows} />
      <CommunitySummary nodes={nodes} recentOffers={recentOffers} />
    </div>
  );
}
