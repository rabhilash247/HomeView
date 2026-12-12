import { useState } from 'react';
import { ArrowRight, BatteryCharging, Car, ChevronDown, ChevronUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { Slider } from '@/components/ui/Slider';
import { Toggle } from '@/components/ui/Toggle';
import type { AutoSharingRow } from '@/features/home-flow/useHomeFlow';
import type { CommunityNodeRow } from '@/features/community/useCommunityQuery';

interface AutoSharingCardProps {
  settings: AutoSharingRow | null | undefined;
  batteryPercent: number;
  batteryKw: number;
  evKw: number;
  evStations: CommunityNodeRow[];
  onUpdate: (patch: Partial<AutoSharingRow>) => void;
}

export function AutoSharingCard({
  settings,
  batteryPercent,
  batteryKw,
  evKw,
  evStations,
  onUpdate,
}: AutoSharingCardProps) {
  const [showStations, setShowStations] = useState(false);
  const enabled = settings?.enabled ?? true;
  const sendToEv = settings?.send_to_ev_when_full ?? true;
  const reserve = settings?.battery_reserve_percent ?? 25;

  return (
    <Card className="p-5 md:p-6 flex flex-col gap-5 border border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-white">Auto sharing</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            When your battery is full, extra solar goes to nearby EV stations. Sharing to the utility grid is not enabled.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-neutral-200">
            {enabled ? 'Sharing is ON' : 'Sharing is PAUSED'}
          </span>
          <Toggle
            checked={enabled}
            onChange={(val) => onUpdate({ enabled: val })}
            tone="green"
            ariaLabel="Toggle auto sharing"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-white">1 Battery</span>
            <Pill tone="green">Charging {batteryKw.toFixed(1)} kW</Pill>
            <span className="text-[11px] text-neutral-400">{Math.round(batteryPercent)}% charged</span>
          </div>
          <div className="text-right">
            <BatteryCharging className="w-4 h-4 text-[#2ee59d] ml-auto mb-1" />
            <span className="text-sm font-semibold text-white tabular-nums">{batteryKw.toFixed(1)} kW</span>
          </div>
        </div>

        <div className="hidden md:flex flex-col items-center justify-center text-neutral-500">
          {evKw > 0.05 && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mb-1 animate-pulse" />}
          <ArrowRight className="w-4 h-4" />
        </div>

        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-white">2 EV stations</span>
            <Pill tone="teal">{enabled && sendToEv ? `Taking ${evKw.toFixed(1)} kW` : 'Paused'}</Pill>
            <span className="text-[11px] text-neutral-400">Today 0.0 kWh, Rs 0</span>
          </div>
          <div className="text-right">
            <Car className="w-4 h-4 text-cyan-400 ml-auto mb-1" />
            <span className="text-sm font-semibold text-white tabular-nums">{evKw.toFixed(1)} kW</span>
            <button
              type="button"
              onClick={() => setShowStations((v) => !v)}
              className="mt-1 inline-flex items-center gap-0.5 text-[11px] text-sky-400 hover:underline cursor-pointer"
            >
              See stations {showStations ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {showStations && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {evStations.map((st) => (
            <div
              key={st.id}
              className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between text-xs"
            >
              <span className="text-neutral-200 font-medium">{st.label}</span>
              <span className="text-cyan-300 tabular-nums">{st.live_kw.toFixed(1)} kW load</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-neutral-300">
        Your battery is {Math.round(batteryPercent)}% full, so extra solar is charging nearby EV stations.
      </p>

      <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Send extra to EV stations when your battery is full</p>
            <p className="text-[11px] text-neutral-400">
              Powers local community EV chargers — you can only share with neighbours and EV stations, not the grid
            </p>
          </div>
          <Toggle
            checked={sendToEv}
            disabled={!enabled}
            onChange={(val) => onUpdate({ send_to_ev_when_full: val })}
            tone="teal"
            ariaLabel="Send extra to EV stations"
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">Keep at least {reserve}% in my battery</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-white tabular-nums">
              {reserve}%
            </span>
          </div>
          <Slider
            value={reserve}
            min={0}
            max={50}
            step={5}
            onChange={(val) => onUpdate({ battery_reserve_percent: val })}
            ariaLabel="Battery reserve percentage"
          />
          <div className="flex justify-between text-[11px] text-neutral-500">
            <span>0%</span>
            <span>50%</span>
          </div>
        </div>

        <p className="text-[11px] italic text-neutral-500">
          Demo simulation: sharing is limited to neighbours and local EV stations (grid export is
          disabled). Real community sharing depends on your electricity company and state rules.
        </p>
      </div>
    </Card>
  );
}
