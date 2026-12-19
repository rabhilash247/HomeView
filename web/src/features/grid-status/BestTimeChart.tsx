import { useState } from 'react';
import { AlertTriangle, Clock, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { getCarbonColor } from '@/lib/colorScales';
import { formatIstHour24 } from '@/lib/formatters';
import { useLanguage } from '@/lib/i18n';
import type { GridForecastPoint } from '@shared/schemas/grid';

interface BestTimeChartProps {
  forecast: GridForecastPoint[];
  isLoading: boolean;
}

function formatHourRange(iso: string): string {
  const start = new Date(iso);
  const end = new Date(start.getTime() + 3_600_000);
  return `${formatIstHour24(start.toISOString())} - ${formatIstHour24(end.toISOString())}`;
}

export function BestTimeChart({ forecast, isLoading }: BestTimeChartProps) {
  const { t } = useLanguage();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (isLoading) {
    return (
      <Card className="p-5 min-h-[228px] animate-pulse">
        <div className="h-5 w-44 bg-white/10 rounded mb-4" />
        <div className="h-28 bg-white/5 rounded-xl" />
      </Card>
    );
  }

  if (forecast.length === 0) {
    return (
      <Card className="p-5 flex flex-col justify-between min-h-[228px] border border-white/10">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight flex items-center gap-2">
            <span>{t('grid.bestTimeTitle')}</span>
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
          </h3>
          <p className="text-[12px] text-neutral-400 mt-0.5">{t('grid.bestTimeSubtitle')}</p>
        </div>
        <p className="text-xs text-neutral-400 my-auto">
          Forecast data unavailable. Run <code className="text-neutral-300">grid-refresh</code> to
          populate 24-hour carbon windows.
        </p>
      </Card>
    );
  }

  let minIdx = 0;
  let maxIdx = 0;
  forecast.forEach((pt, idx) => {
    if (pt.carbon_intensity < forecast[minIdx]!.carbon_intensity) minIdx = idx;
    if (pt.carbon_intensity > forecast[maxIdx]!.carbon_intensity) maxIdx = idx;
  });

  const chartMax = Math.max(700, ...forecast.map((d) => d.carbon_intensity));
  const bestWindowLabel = formatHourRange(forecast[minIdx]!.hour);
  const peakWindowLabel = formatHourRange(forecast[maxIdx]!.hour);

  return (
    <div className="glass-panel rounded-2xl p-5 flex flex-col gap-3.5 border border-white/10 transition-all h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight leading-tight flex items-center gap-2">
            <span>{t('grid.bestTimeTitle')}</span>
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
          </h3>
          <p className="text-[12px] text-neutral-400 mt-0.5">{t('grid.bestTimeSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
            <Sparkles className="w-3 h-3" />
            <span>{t('grid.best')} : {bestWindowLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
            <AlertTriangle className="w-3 h-3" />
            <span>{t('grid.peak')} : {peakWindowLabel}</span>
          </div>
        </div>
      </div>

      <div className="relative pt-6 pb-2">
        {hoveredIdx !== null && forecast[hoveredIdx] && (
          <div
            className="absolute top-0 px-2 py-0.5 rounded-md bg-neutral-900/90 text-[11px] text-white border border-white/15 pointer-events-none z-10 transition-all font-mono whitespace-nowrap"
            style={{
              left: `${Math.max(12, Math.min(88, (hoveredIdx / forecast.length) * 100))}%`,
              transform: 'translateX(-50%)',
            }}
          >
            {formatIstHour24(forecast[hoveredIdx]!.hour)}: {Math.round(forecast[hoveredIdx]!.carbon_intensity)} gCO₂eq/kWh
          </div>
        )}

        <div className="h-28 flex items-end gap-1 px-1 bg-black/20 rounded-xl p-2 border border-white/5 relative">
          <div className="absolute inset-x-2 top-1/4 border-b border-white/5 pointer-events-none" />
          <div className="absolute inset-x-2 top-2/4 border-b border-white/5 pointer-events-none" />
          <div className="absolute inset-x-2 top-3/4 border-b border-white/5 pointer-events-none" />

          {forecast.map((item, idx) => {
            const barHeightPct = Math.max(12, (item.carbon_intensity / chartMax) * 100);
            const isCleanest = idx === minIdx;
            const isDirtiest = idx === maxIdx;
            const isCurrent = idx === 0;
            const barColor = getCarbonColor(item.carbon_intensity);

            return (
              <div
                key={item.hour}
                className="flex-1 h-full flex flex-col justify-end items-center relative group cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isCleanest && (
                  <div className="absolute -top-4 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
                {isDirtiest && (
                  <div className="absolute -top-4 w-1.5 h-1.5 rounded-full bg-amber-400" />
                )}

                <div
                  className={`w-full rounded-xs transition-all duration-200 ${
                    hoveredIdx === idx ? 'brightness-125 scale-y-105' : 'opacity-90'
                  } ${isCurrent ? 'ring-1 ring-white/60' : ''}`}
                  style={{
                    height: `${barHeightPct}%`,
                    backgroundColor: barColor,
                  }}
                />

                {isCurrent && (
                  <div className="absolute -bottom-4 text-[9px] font-bold text-white tracking-tighter uppercase">
                    {t('grid.now')}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-between items-center text-[10px] text-neutral-400 font-mono mt-3 px-2">
          <span>{formatIstHour24(forecast[0]!.hour)}</span>
          {forecast[6] && <span>{formatIstHour24(forecast[6]!.hour)}</span>}
          {forecast[12] && <span>{formatIstHour24(forecast[12]!.hour)}</span>}
          {forecast[18] && <span>{formatIstHour24(forecast[18]!.hour)}</span>}
          <span>{formatIstHour24(forecast[forecast.length - 1]!.hour)}</span>
        </div>
      </div>
    </div>
  );
}
