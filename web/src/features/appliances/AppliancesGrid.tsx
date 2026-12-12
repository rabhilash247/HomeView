import { DeviceCard } from './DeviceCard';
import type { ApplianceRow } from './useAppliances';

interface AppliancesGridProps {
  appliances: ApplianceRow[];
  isLoading: boolean;
  onToggle: (
    appliance: ApplianceRow,
    field: 'power_on' | 'auto_mode' | 'grid_responsive',
    value: boolean
  ) => void;
}

export function AppliancesGrid({ appliances, isLoading, onToggle }: AppliancesGridProps) {
  const activeCount = appliances.filter((a) => a.power_on).length;

  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-white">Home Appliances &amp; Loads</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Toggle devices, set auto-clean mode, or participate in frequency support
          </p>
        </div>
        <span className="text-xs text-neutral-400 tabular-nums">
          {activeCount} of {appliances.length} active
        </span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[116px] rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : appliances.length === 0 ? (
        <div className="glass-panel rounded-2xl p-6 text-center text-xs text-neutral-400">
          No appliances found for this home yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {appliances.map((appliance) => (
            <DeviceCard
              key={appliance.id}
              appliance={appliance}
              onToggle={(field, value) => onToggle(appliance, field, value)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
