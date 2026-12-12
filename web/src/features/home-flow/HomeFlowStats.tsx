import { BatteryCharging, Home, Send, Sun } from 'lucide-react';
import { GlassStatCard } from '@/components/ui/GlassStatCard';
import type { PriorityAllocation } from '@/lib/energyMath';

interface HomeFlowStatsProps {
  allocation: PriorityAllocation;
  solarCapacityKw: number;
  source: 'device' | 'estimated';
}

export function HomeFlowStats({ allocation, solarCapacityKw, source }: HomeFlowStatsProps) {
  const sentTotal = allocation.toNeighboursKw + allocation.toGridKw;
  const batteryCaption =
    allocation.toBatteryKw > 0.05
      ? `Charging ${allocation.toBatteryKw.toFixed(1)} kW`
      : allocation.fromBatteryKw > 0.05
        ? `Discharging ${allocation.fromBatteryKw.toFixed(1)} kW`
        : allocation.batteryPercent >= 99
          ? 'Full'
          : 'Idle';

  const sentCaption =
    allocation.toNeighboursKw > 0.05
      ? 'To neighbours'
      : allocation.toGridKw > 0.05
        ? 'To the grid'
        : 'Nothing to send';

  const badge = source === 'estimated' ? 'Estimated' : undefined;

  return (
    <div className="hv-glass-stat-grid">
      <GlassStatCard
        label="Solar now"
        value={allocation.solarKw.toFixed(1)}
        unit="kW"
        ratio={allocation.solarKw / Math.max(1, solarCapacityKw)}
        accent="solar"
        icon={<Sun className="w-[18px] h-[18px]" />}
        badge={badge}
      />
      <GlassStatCard
        label="Battery Storage"
        value={String(Math.round(allocation.batteryPercent))}
        unit="%"
        caption={batteryCaption}
        ratio={allocation.batteryPercent / 100}
        accent="battery"
        icon={<BatteryCharging className="w-[18px] h-[18px]" />}
      />
      <GlassStatCard
        label="Home use"
        value={allocation.homeKw.toFixed(1)}
        unit="kW"
        ratio={allocation.homeKw / 6.0}
        accent="home"
        icon={<Home className="w-[18px] h-[18px]" />}
      />
      <GlassStatCard
        label="Sent to peers / grid"
        value={sentTotal.toFixed(1)}
        unit="kW"
        caption={sentCaption}
        ratio={sentTotal / 4.0}
        accent="sent"
        icon={<Send className="w-[18px] h-[18px]" />}
      />
    </div>
  );
}
