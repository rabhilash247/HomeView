import { Activity, Clock, Shield, Zap } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';

interface GridSupportCardProps {
  activeSupportKw: number;
  eventsHelped: number;
  energyShiftedKwh: number;
}

export function GridSupportCard({
  activeSupportKw,
  eventsHelped,
  energyShiftedKwh,
}: GridSupportCardProps) {
  return (
    <Card variant="card" className="p-5 flex flex-col justify-between gap-4 border border-white/[0.08]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-teal-300" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-white">Your home&apos;s grid support</h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Automated load-shedding and demand absorption supporting 50.00 Hz stability
            </p>
          </div>
        </div>
        <Pill tone="teal">FCR Ready</Pill>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="glass-panel p-3 rounded-xl border border-white/[0.06]">
          <div className="flex items-center justify-between text-[11px] text-neutral-400">
            <span>Current support</span>
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-lg font-bold text-white mt-2 tabular-nums">
            {activeSupportKw.toFixed(1)}{' '}
            <span className="text-xs font-normal text-neutral-400">kW active</span>
          </p>
          <p className="text-[10px] text-neutral-500 mt-1">All loads nominal</p>
        </div>

        <div className="glass-panel p-3 rounded-xl border border-white/[0.06]">
          <div className="flex items-center justify-between text-[11px] text-neutral-400">
            <span>Events helped this week</span>
            <Activity className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <p className="text-lg font-bold text-white mt-2 tabular-nums">
            {eventsHelped}{' '}
            <span className="text-xs font-normal text-neutral-400">disturbances</span>
          </p>
          <p className="text-[10px] text-neutral-500 mt-1">100% automated response</p>
        </div>

        <div className="glass-panel p-3 rounded-xl border border-white/[0.06]">
          <div className="flex items-center justify-between text-[11px] text-neutral-400">
            <span>Energy shifted</span>
            <Clock className="w-3.5 h-3.5 text-indigo-300" />
          </div>
          <p className="text-lg font-bold text-indigo-300 mt-2 tabular-nums">
            {energyShiftedKwh.toFixed(1)}{' '}
            <span className="text-xs font-normal text-neutral-400">kWh shifted</span>
          </p>
          <p className="text-[10px] text-neutral-500 mt-1">Prevented grid blackout risk</p>
        </div>
      </div>
    </Card>
  );
}
