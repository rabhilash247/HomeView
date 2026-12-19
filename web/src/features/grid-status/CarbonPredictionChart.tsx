import { useMemo, useRef, useState } from 'react';
import { AlertCircle, Clock, RefreshCw, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useLanguage } from '@/lib/i18n';
import type { GridForecastPoint } from '@shared/schemas/grid';
import { computeSmartSchedule, getUpcoming24hForecast } from './r2ForecastModel';

interface CarbonPredictionChartProps {
  forecast: GridForecastPoint[];
  isLoading: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const CHART_W = 860;
const CHART_H = 252;
const MARGIN = { top: 20, right: 20, bottom: 38, left: 64 };
const PLOT_W = CHART_W - MARGIN.left - MARGIN.right;
const PLOT_H = CHART_H - MARGIN.top - MARGIN.bottom;

function formatHour12(iso: string): string {
  const dt = new Date(iso);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: true,
  }).format(dt);
}

function formatHourPill(iso: string): string {
  const dt = new Date(iso);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

function formatTooltipHeader(iso: string): string {
  const dt = new Date(iso);
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(dt);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
  return `${day}, ${time}`;
}

function buildSmoothPath(pts: ReadonlyArray<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0]!.x} ${pts[0]!.y}`;

  const n = pts.length;
  const slopes: number[] = new Array<number>(n).fill(0);

  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1]!.x - pts[i]!.x;
    const dy = pts[i + 1]!.y - pts[i]!.y;
    slopes[i] = dx !== 0 ? dy / dx : 0;
  }

  const tangents: number[] = new Array<number>(n).fill(0);
  tangents[0] = slopes[0] ?? 0;
  tangents[n - 1] = slopes[n - 2] ?? 0;

  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1] ?? 0;
    const s1 = slopes[i] ?? 0;
    tangents[i] = s0 * s1 <= 0 ? 0 : (s0 + s1) / 2;
  }

  let d = `M ${pts[0]!.x.toFixed(2)} ${pts[0]!.y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const dx = (p1.x - p0.x) / 3;
    const cp1x = p0.x + dx;
    const cp1y = p0.y + tangents[i]! * dx;
    const cp2x = p1.x - dx;
    const cp2y = p1.y - tangents[i + 1]! * dx;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export function CarbonPredictionChart({
  forecast,
  isLoading,
  isError = false,
  errorMessage,
  onRetry,
}: CarbonPredictionChartProps) {
  const { t } = useLanguage();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pointer, setPointer] = useState<{
    snappedIdx: number;
    pointerY: number;
    hoverIntensity: number;
  } | null>(null);

  const upcoming = useMemo(() => getUpcoming24hForecast(forecast), [forecast]);
  const schedule = useMemo(() => computeSmartSchedule(upcoming, 2), [upcoming]);

  const { yMin, yMax, yTicks, coords, linePath } = useMemo(() => {
    if (upcoming.length === 0) {
      return {
        yMin: 0,
        yMax: 600,
        yTicks: [0, 200, 400, 600],
        coords: [] as Array<{ x: number; y: number; point: GridForecastPoint }>,
        linePath: '',
      };
    }

    const values = upcoming.map((p) => p.carbon_intensity);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const pad = Math.max(30, Math.round((rawMax - rawMin) * 0.2));
    const min = Math.max(0, Math.floor((rawMin - pad) / 50) * 50);
    const max = Math.ceil((rawMax + pad) / 50) * 50;
    const span = Math.max(100, max - min);

    const ticks = Array.from({ length: 5 }, (_, i) => Math.round(min + (span * i) / 4));
    const n = upcoming.length;
    const pts = upcoming.map((pt, idx) => {
      const x = MARGIN.left + (n > 1 ? (idx / (n - 1)) * PLOT_W : PLOT_W / 2);
      const y = MARGIN.top + PLOT_H - ((pt.carbon_intensity - min) / span) * PLOT_H;
      return { x, y, point: pt };
    });

    return {
      yMin: min,
      yMax: max,
      yTicks: ticks,
      coords: pts,
      linePath: buildSmoothPath(pts),
    };
  }, [upcoming]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || coords.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const svgY = ((e.clientY - rect.top) / rect.height) * CHART_H;

    const clampedX = Math.max(MARGIN.left, Math.min(MARGIN.left + PLOT_W, svgX));
    const clampedY = Math.max(MARGIN.top, Math.min(MARGIN.top + PLOT_H, svgY));

    const ratioX = (clampedX - MARGIN.left) / PLOT_W;
    const snappedIdx = Math.max(
      0,
      Math.min(coords.length - 1, Math.round(ratioX * (coords.length - 1)))
    );

    const ratioY = 1 - (clampedY - MARGIN.top) / PLOT_H;
    const hoverIntensity = Math.round(yMin + ratioY * (yMax - yMin));

    setPointer({ snappedIdx, pointerY: clampedY, hoverIntensity });
  };

  if (isLoading) {
    return (
      <Card className="p-5 min-h-[300px] flex flex-col justify-between border border-white/10 animate-pulse">
        <div className="space-y-2">
          <div className="h-5 w-64 bg-white/10 rounded" />
          <div className="h-3.5 w-44 bg-white/5 rounded" />
        </div>
        <div className="h-48 bg-white/[0.04] rounded-xl my-4" />
        <div className="h-3.5 w-56 bg-white/5 rounded" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="p-5 min-h-[260px] flex flex-col justify-between border border-red-500/20">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight flex items-center gap-2">
            <span>Next 24 Hours Carbon Intensity Prediction</span>
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
          </h3>
          <p className="text-[12px] text-neutral-400 mt-0.5">
            Mainland India (IN) • Predicted gCO₂eq/kWh
          </p>
        </div>
        <div className="my-auto flex flex-col items-start gap-3 py-6">
          <div className="flex items-center gap-2 text-red-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage || 'Failed to load live 24-hour carbon intensity forecast.'}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </Card>
    );
  }

  if (upcoming.length === 0) {
    return (
      <Card className="p-5 min-h-[260px] flex flex-col justify-between border border-white/10">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight flex items-center gap-2">
            <span>Next 24 Hours Carbon Intensity Prediction</span>
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
          </h3>
          <p className="text-[12px] text-neutral-400 mt-0.5">
            Mainland India (IN) • Predicted gCO₂eq/kWh
          </p>
        </div>
        <div className="my-auto flex flex-col items-start gap-3 py-6">
          <p className="text-xs text-neutral-400 leading-relaxed max-w-md">
            {errorMessage ||
              'Upcoming 24-hour forecast data is currently unavailable from Electricity Maps API v5.'}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh forecast</span>
            </button>
          )}
        </div>
      </Card>
    );
  }

  const activeCoord = pointer ? coords[pointer.snappedIdx] ?? null : null;
  const xTickIndices = Array.from(
    new Set([
      0,
      Math.floor((upcoming.length - 1) * 0.2),
      Math.floor((upcoming.length - 1) * 0.4),
      Math.floor((upcoming.length - 1) * 0.6),
      Math.floor((upcoming.length - 1) * 0.8),
      upcoming.length - 1,
    ])
  ).filter((i) => i >= 0 && i < coords.length);

  // Position tooltip beside the active dot (flips left when near the right edge)
  const tooltipOnLeft = activeCoord ? activeCoord.x > MARGIN.left + PLOT_W * 0.68 : false;
  const tooltipLeftPct = activeCoord
    ? ((activeCoord.x + (tooltipOnLeft ? -14 : 14)) / CHART_W) * 100
    : 50;
  const tooltipTopPct = activeCoord
    ? Math.max(6, Math.min(62, ((activeCoord.y - 34) / CHART_H) * 100))
    : 12;

  return (
    <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3 border border-white/10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-semibold text-white tracking-tight leading-tight flex items-center gap-2">
            <span>{t('grid.predictionTitle')}</span>
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
          </h3>
          <p className="text-[12px] text-neutral-400 mt-0.5">
            {t('grid.predictionSubtitle')}
          </p>
        </div>

        {schedule && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
            <Sparkles className="w-3 h-3" />
            <span>
              {t('grid.bestWindow')}: {formatHour12(schedule.bestWindowStart)} –{' '}
              {formatHour12(schedule.bestWindowEnd)}
            </span>
          </div>
        )}
      </div>

      {/* Finance-style Horizontal Crosshair Line Chart */}
      <div className="relative w-full select-none">
        {pointer && activeCoord && (
          <div
            className="absolute z-20 pointer-events-none px-3.5 py-2.5 rounded-xl bg-[#16181d]/95 border border-white/10 shadow-2xl backdrop-blur-md text-[12px] whitespace-nowrap transition-[left,top] duration-75"
            style={{
              left: `${tooltipLeftPct}%`,
              top: `${tooltipTopPct}%`,
              transform: tooltipOnLeft ? 'translateX(-100%)' : 'translateX(0)',
            }}
          >
            <div className="text-neutral-300 text-[11.5px] font-medium leading-tight">
              {formatTooltipHeader(activeCoord.point.hour)}
            </div>
            <div className="flex items-center justify-between gap-6 mt-1.5">
              <span className="inline-flex items-center gap-1.5 text-neutral-400 text-[11.5px]">
                <span className="w-2 h-2 rounded-full bg-[#60a5fa]" />
                <span>{t('grid.carbon')}</span>
              </span>
              <span className="text-white font-semibold font-mono tabular-nums">
                {Math.round(activeCoord.point.carbon_intensity)} g
              </span>
            </div>
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label="Next 24 Hours Carbon Intensity Prediction"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setPointer(null)}
          className="w-full h-auto block cursor-crosshair touch-none"
        >
          {/* Horizontal grid lines + Y-axis labels (fade under the pill) */}
          {yTicks.map((tick) => {
            const y = MARGIN.top + PLOT_H - ((tick - yMin) / Math.max(1, yMax - yMin)) * PLOT_H;
            const nearPill = pointer ? Math.abs(pointer.pointerY - y) < 18 : false;
            return (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={MARGIN.left + PLOT_W}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                />
                <text
                  x={MARGIN.left - 12}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="rgba(255,255,255,0.45)"
                  fontSize="11"
                  fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
                  style={{
                    opacity: nearPill ? 0.1 : 1,
                    transition: 'opacity 120ms ease',
                  }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* X-axis upcoming hourly labels (fade under the X-axis pill) */}
          {xTickIndices.map((idx) => {
            const c = coords[idx]!;
            const nearXPill = activeCoord ? Math.abs(activeCoord.x - c.x) < 46 : false;
            return (
              <text
                key={c.point.hour}
                x={c.x}
                y={CHART_H - 12}
                textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
                fill="rgba(255,255,255,0.45)"
                fontSize="11"
                fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
                style={{
                  opacity: nearXPill ? 0.1 : 1,
                  transition: 'opacity 120ms ease',
                }}
              >
                {formatHour12(c.point.hour)}
              </text>
            );
          })}

          {/* Single smooth 24-hour prediction line (dims subtly while inspecting) */}
          <path
            d={linePath}
            fill="none"
            stroke="#60a5fa"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              opacity: pointer ? 0.42 : 0.95,
              transition: 'opacity 150ms ease',
            }}
          />

          {/* Finance-style horizontal + snapped vertical crosshair with Y and X pills */}
          {pointer && activeCoord && (
            <g className="pointer-events-none">
              {/* Vertical column line snapped to the forecast hour */}
              <line
                x1={activeCoord.x}
                x2={activeCoord.x}
                y1={MARGIN.top}
                y2={MARGIN.top + PLOT_H}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />

              {/* Horizontal line following pointer Y */}
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + PLOT_W}
                y1={pointer.pointerY}
                y2={pointer.pointerY}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />

              {/* Highlighted short curve segment around active point */}
              <circle cx={activeCoord.x} cy={activeCoord.y} r="10" fill="rgba(96, 165, 250, 0.22)" />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="4"
                fill="#60a5fa"
                stroke="#0b0d12"
                strokeWidth="1.5"
              />

              {/* Rolling Y-axis white capsule pill */}
              <g transform={`translate(4, ${pointer.pointerY - 12})`}>
                <rect
                  x="0"
                  y="0"
                  width={MARGIN.left - 12}
                  height="24"
                  rx="12"
                  fill="#ffffff"
                />
                <text
                  x={(MARGIN.left - 12) / 2}
                  y="15.5"
                  textAnchor="middle"
                  fill="#09090b"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
                >
                  {pointer.hoverIntensity}g
                </text>
              </g>

              {/* Snapped X-axis white capsule pill */}
              <g
                transform={`translate(${Math.max(
                  MARGIN.left,
                  Math.min(MARGIN.left + PLOT_W - 68, activeCoord.x - 34)
                )}, ${MARGIN.top + PLOT_H + 8})`}
              >
                <rect x="0" y="0" width="68" height="24" rx="12" fill="#ffffff" />
                <text
                  x="34"
                  y="15.5"
                  textAnchor="middle"
                  fill="#09090b"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
                >
                  {formatHourPill(activeCoord.point.hour)}
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>

      {/* Footer matching reference */}
      <div className="flex flex-col gap-1 pt-2 border-t border-white/[0.06] text-[12px]">
        <div className="font-medium text-white leading-snug">
          {schedule
            ? t('grid.smartScheduleHint', {
                start: formatHour12(schedule.bestWindowStart),
                end: formatHour12(schedule.bestWindowEnd),
                avg: schedule.bestAvgIntensity,
              })
            : t('grid.crosshairHint')}
        </div>
        <div className="text-neutral-400 text-[11.5px] leading-snug">
          {t('grid.axisFadeHint')}
        </div>
      </div>
    </div>
  );
}
