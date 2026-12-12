import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2 } from 'lucide-react';
import { applyFaultModifier, type FaultMode } from '@/lib/energyMath';
import { formatIstHour24 } from '@/lib/formatters';
import type { EnergyReadingRow } from './useHomeFlow';
import { LineChart, type LineSeries } from './LineChart';

interface GenerationChartsProps {
  readings: EnergyReadingRow[];
  faultMode: FaultMode;
}

export function GenerationCharts({ readings, faultMode }: GenerationChartsProps) {
  const [maxGen, setMaxGen] = useState(false);
  const [collapsedGen, setCollapsedGen] = useState(false);
  const [maxExp, setMaxExp] = useState(false);
  const [collapsedExp, setCollapsedExp] = useState(false);

  const hasFault = faultMode !== 'none';

  const { labels, genSeries, expSeries, peakSolar } = useMemo(() => {
    const pts = readings.map((r, idx) => {
      const expected = Number((r.expected_solar_kw || r.solar_kw).toFixed(2));
      const actual =
        r.source === 'estimated'
          ? Number(applyFaultModifier(expected, faultMode).toFixed(2))
          : Number(r.solar_kw.toFixed(2));
      const timeLabel = idx === readings.length - 1 && readings.length === 25 ? '24:00' : formatIstHour24(r.recorded_at);
      return {
        time: timeLabel,
        solar: actual,
        expected,
        home: Number(r.home_kw.toFixed(2)),
        batteryExport: Number((r.battery_kw + r.neighbours_kw + r.export_kw).toFixed(2)),
      };
    });

    const peak = pts.reduce((m, d) => Math.max(m, d.solar), 0);

    return {
      labels: pts.map((p) => p.time),
      peakSolar: peak,
      genSeries: [
        { name: 'Solar generation', data: pts.map((p) => p.solar) },
        { name: 'Home use', data: pts.map((p) => p.home) },
        { name: 'Battery & export', data: pts.map((p) => p.batteryExport) },
      ] satisfies LineSeries[],
      expSeries: [
        {
          name: 'Actual generation',
          data: pts.map((p) => p.solar),
          color: '#f87171',
        },
        {
          name: 'Expected target',
          data: pts.map((p) => p.expected),
          dashed: true,
        },
      ] satisfies LineSeries[],
    };
  }, [readings, faultMode]);

  return (
    <div className="flex flex-col gap-4">
      <section className="glass-panel rounded-[var(--lt-radius-panel)] p-4 md:p-5 flex flex-col gap-3 border border-(--lt-line)">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-[14px] font-semibold text-(--lt-ink) leading-tight">
              Today&apos;s generation curve
            </h4>
            <p className="text-[11px] text-(--lt-ink-3) mt-0.5">
              HomeView 24-hour solar generation &amp; home dispatch · Peak {peakSolar.toFixed(1)} kW
            </p>
          </div>
          <div className="flex items-center gap-1">
            {!collapsedGen && (
              <button
                type="button"
                onClick={() => setMaxGen((v) => !v)}
                aria-label="Toggle generation chart height"
                className="p-1.5 rounded-lg hover:bg-white/10 text-(--lt-ink-3) hover:text-(--lt-ink) cursor-pointer"
              >
                {maxGen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsedGen((v) => !v)}
              aria-label="Collapse generation chart"
              className="p-1.5 rounded-lg hover:bg-white/10 text-(--lt-ink-3) hover:text-(--lt-ink) cursor-pointer"
            >
              {collapsedGen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {!collapsedGen && labels.length > 0 && (
          <LineChart
            labels={labels}
            series={genSeries}
            height={maxGen ? 280 : 210}
            min={0}
            ticks={4}
            area
            curve="smooth"
            legend
            formatValue={(v) => `${v.toFixed(1)} kW`}
            formatTick={(v) => `${Number.isInteger(v) ? v : v.toFixed(1)} kW`}
            label="HomeView today's solar generation curve"
          />
        )}
      </section>

      <section className="glass-panel rounded-[var(--lt-radius-panel)] p-4 md:p-5 flex flex-col gap-3 border border-(--lt-line)">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-[14px] font-semibold text-(--lt-ink) leading-tight">
                Expected vs actual generation
              </h4>
              <span
                className="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-red-500/15 text-red-300 border-red-500/30"
              >
                {hasFault ? 'Fault gap' : 'Fault gap'}
              </span>
            </div>
            <p className="text-[11px] text-(--lt-ink-3) mt-0.5">
              HomeView diagnostics &amp; target tracking
            </p>
          </div>
          <div className="flex items-center gap-1">
            {!collapsedExp && (
              <button
                type="button"
                onClick={() => setMaxExp((v) => !v)}
                aria-label="Toggle expected vs actual chart height"
                className="p-1.5 rounded-lg hover:bg-white/10 text-(--lt-ink-3) hover:text-(--lt-ink) cursor-pointer"
              >
                {maxExp ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsedExp((v) => !v)}
              aria-label="Collapse expected vs actual chart"
              className="p-1.5 rounded-lg hover:bg-white/10 text-(--lt-ink-3) hover:text-(--lt-ink) cursor-pointer"
            >
              {collapsedExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {!collapsedExp && labels.length > 0 && (
          <LineChart
            labels={labels}
            series={expSeries}
            height={maxExp ? 280 : 210}
            min={0}
            ticks={4}
            area
            curve="smooth"
            legend
            formatValue={(v) => `${v.toFixed(1)} kW`}
            formatTick={(v) => `${Number.isInteger(v) ? v : v.toFixed(1)} kW`}
            label="HomeView expected vs actual solar generation"
          />
        )}
      </section>
    </div>
  );
}
