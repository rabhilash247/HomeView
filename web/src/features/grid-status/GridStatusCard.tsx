import { AlertTriangle, CheckCircle2, Info, Sparkles, Sun } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { getCarbonColor, getCarbonVerdict } from '@/lib/colorScales';
import { formatIstDate, formatIstTime } from '@/lib/formatters';
import type { GridStatusResult } from './useGridStatus';

interface GridStatusCardProps {
  data: GridStatusResult | undefined;
  zoneName: string;
  isLoading: boolean;
}

function MiniRingGauge({ percent, label, color }: { percent: number; label: string; color: string }) {
  const radius = 22;
  const stroke = 4.5;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - (Math.max(0, Math.min(100, percent)) / 100) * arcLength;

  return (
    <div className="flex flex-col items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 h-[104px]">
      <div className="relative w-12 h-12 flex items-center justify-center mt-1">
        <svg height="48" width="48" className="rotate-[135deg] overflow-visible" aria-hidden="true">
          <circle
            stroke="rgba(255,255,255,0.12)"
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
            r={normalizedRadius}
            cx="24"
            cy="24"
          />
          <circle
            stroke={color}
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={`${arcLength} ${circumference}`}
            style={{ strokeDashoffset }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx="24"
            cy="24"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <span className="absolute text-[12px] font-semibold text-white tracking-tight tabular-nums">
          {Math.round(percent)}%
        </span>
      </div>
      <div className="text-[11px] text-neutral-300 font-medium">{label}</div>
    </div>
  );
}

export function GridStatusCard({ data, zoneName, isLoading }: GridStatusCardProps) {
  const current = data?.current ?? null;

  if (isLoading) {
    return (
      <Card className="p-5 flex flex-col justify-between min-h-[228px] animate-pulse">
        <div className="h-5 w-36 bg-white/10 rounded" />
        <div className="grid grid-cols-3 gap-2.5 my-4">
          <div className="h-[104px] bg-white/5 rounded-xl" />
          <div className="h-[104px] bg-white/5 rounded-xl" />
          <div className="h-[104px] bg-white/5 rounded-xl" />
        </div>
        <div className="h-4 w-48 bg-white/10 rounded" />
      </Card>
    );
  }

  if (!current || data?.status === 'unavailable') {
    return (
      <Card className="p-5 flex flex-col justify-between min-h-[228px] border border-white/10">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-white tracking-tight">Live Grid Status</h3>
          <Pill tone="neutral">Data unavailable</Pill>
        </div>
        <p className="text-xs text-neutral-400 my-auto">
          No cached carbon intensity rows found for {zoneName || 'this zone'}. Connect Supabase and run{' '}
          <code className="text-neutral-300">grid-refresh</code> to populate live grid data.
        </p>
      </Card>
    );
  }

  const verdict = getCarbonVerdict(current.carbon_intensity);
  const VerdictIcon =
    verdict.tone === 'green' ? CheckCircle2 : verdict.tone === 'red' ? AlertTriangle : Sparkles;
  const verdictBg =
    verdict.tone === 'green'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : verdict.tone === 'red'
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  const fetched = new Date(current.fetched_at);

  return (
    <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4 border border-white/10 transition-all h-full">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight leading-tight flex items-center gap-2">
            <span>Live Grid Status</span>
            {current.is_preliminary && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-medium">
                <svg width="8" height="8" viewBox="0 0 10 10" className="stroke-current" aria-hidden="true">
                  <circle cx="5" cy="5" r="3.5" fill="none" strokeWidth="1.2" strokeDasharray="2 1.5" />
                </svg>
                Preliminary
              </span>
            )}
          </h3>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            {zoneName} · {formatIstDate(fetched)} at {formatIstTime(fetched)} IST
          </p>
        </div>

        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${verdictBg}`}>
          <VerdictIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{verdict.label}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="flex flex-col items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 h-[104px]">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-md mt-0.5 transition-colors duration-300"
            style={{ backgroundColor: getCarbonColor(current.carbon_intensity) }}
          >
            <span className="text-[14px] leading-tight font-mono tracking-tight">
              {Math.round(current.carbon_intensity)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-neutral-300 font-medium">
            <span>gCO₂eq/kWh</span>
            <Info className="w-2.5 h-2.5 text-neutral-400" />
          </div>
        </div>

        <MiniRingGauge percent={current.carbon_free_percent} label="Carbon-free" color="#7fb95a" />
        <MiniRingGauge percent={current.renewable_percent} label="Renewable" color="#0b9477" />
      </div>

      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-neutral-300">
        <div className="flex items-center gap-2">
          <span className="text-neutral-400 text-[11px]">Dominant source:</span>
          <div className="flex items-center gap-1.5 font-medium text-white capitalize bg-white/5 px-2 py-0.5 rounded-lg border border-white/[0.08]">
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>{current.dominant_source ?? 'Mixed'}</span>
          </div>
        </div>
        {typeof current.total_generation_gw === 'number' && (
          <div className="text-[11px] text-neutral-400 font-mono">
            Total: {current.total_generation_gw.toFixed(1)} GW
          </div>
        )}
      </div>
    </div>
  );
}
