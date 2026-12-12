import { useEffect } from 'react';
import { ChevronRight, X, Zap } from 'lucide-react';

export type HelpModalView = 'overview' | 'breakdown' | null;

interface EnergyShareHelpModalProps {
  view: HelpModalView;
  onChangeView: (next: HelpModalView) => void;
  batteryKw: number;
  neighboursKw: number;
  exportKw: number;
}

const OVERVIEW_POINTS = [
  'kW shows live power flow — 1 kW is about one electric kettle.',
  'Extra solar fills your battery first, then flows to the grid or EV stations.',
  'Post a share anytime to send clean energy directly to neighbours.',
  'Fair community pricing covers your cost plus a small margin.',
];

export function EnergyShareHelpModal({
  view,
  onChangeView,
  batteryKw,
  neighboursKw,
  exportKw,
}: EnergyShareHelpModalProps) {
  useEffect(() => {
    if (!view) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeView(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, onChangeView]);

  if (!view) return null;

  const batteryDelivered = Math.max(0, batteryKw * 0.95);
  const neighboursDelivered = Math.max(0, neighboursKw * 0.994);
  const neighboursEarned = neighboursKw * 4.0;
  const exportDelivered = Math.max(0, exportKw * 0.96);
  const exportEarned = exportKw * 3.0;

  const rows = [
    {
      destination: 'Your battery',
      sent: batteryKw,
      delivered: batteryDelivered,
      loss: batteryKw > 0 ? '5.0%' : '0.0%',
      rate: '—',
      earned: '—',
    },
    {
      destination: 'Neighbours',
      sent: neighboursKw,
      delivered: neighboursDelivered,
      loss: neighboursKw > 0 ? '0.6%' : '0.0%',
      rate: 'Rs 4.0',
      earned: neighboursKw > 0 ? `Rs ${neighboursEarned.toFixed(1)}` : '—',
    },
    { destination: 'Your area', sent: 0, delivered: 0, loss: '0.0%', rate: 'Rs 3.8', earned: '—' },
    { destination: 'Your city', sent: 0, delivered: 0, loss: '0.0%', rate: 'Rs 3.5', earned: '—' },
    {
      destination: 'Other cities and states',
      sent: 0,
      delivered: 0,
      loss: '0.0%',
      rate: 'Rs 3.2',
      earned: '—',
    },
    {
      destination: 'National grid',
      sent: exportKw,
      delivered: exportDelivered,
      loss: exportKw > 0 ? '4.0%' : '0.0%',
      rate: 'Rs 3.0',
      earned: exportKw > 0 ? `Rs ${exportEarned.toFixed(1)}` : '—',
    },
    {
      destination: 'Anyone who needs it',
      sent: 0,
      delivered: 0,
      loss: '0.0%',
      rate: 'Rs 3.0',
      earned: '—',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
      onClick={() => onChangeView(null)}
    >
      {view === 'overview' ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="HomeView Energy Share"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[380px] rounded-2xl bg-[#16171a] border border-white/10 shadow-2xl p-6 flex flex-col gap-4"
        >
          <div>
            <h2 className="text-[15px] font-semibold text-white">HomeView Energy Share</h2>
            <p className="text-xs text-neutral-400 mt-1">
              How sharing and selling your clean energy works.
            </p>
          </div>

          <ul className="flex flex-col gap-3 my-1">
            {OVERVIEW_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-xs text-neutral-300 leading-relaxed">
                <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onChangeView(null)}
              className="w-full py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer transition-colors"
            >
              Got it
            </button>
            <button
              type="button"
              onClick={() => onChangeView('breakdown')}
              className="w-full py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-200 text-xs font-medium cursor-pointer transition-colors"
            >
              See routing details
            </button>
          </div>
        </div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detailed Energy Breakdown"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[640px] rounded-2xl bg-[#16171a] border border-white/10 shadow-2xl p-6 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <h2 className="text-[15px] font-semibold text-white">Detailed Energy Breakdown</h2>
            </div>
            <button
              type="button"
              onClick={() => onChangeView(null)}
              aria-label="Close"
              className="p-1 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] text-neutral-400">
                  <th className="py-2 pr-3 font-medium">Destination</th>
                  <th className="py-2 px-2 text-right font-medium">Sent (kW)</th>
                  <th className="py-2 px-2 text-right font-medium">Delivered (kW)</th>
                  <th className="py-2 px-2 text-right font-medium">Loss (%)</th>
                  <th className="py-2 px-2 text-right font-medium">Rate (Rs/kWh)</th>
                  <th className="py-2 pl-2 text-right font-medium">Earned (Rs/h)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {rows.map((row) => (
                  <tr key={row.destination} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 text-neutral-200">{row.destination}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-neutral-200">
                      {row.sent.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-neutral-200">
                      {row.delivered.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-neutral-400">
                      {row.loss}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-neutral-300">
                      {row.rate}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-emerald-400 font-medium">
                      {row.earned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <p className="text-xs font-semibold text-white">Why is some energy lost?</p>
            <p className="text-[11.5px] text-neutral-400 mt-1 leading-relaxed">
              Wires get a little warm when energy travels. The farther it goes, the more is lost.
              HomeView always picks the route with the least loss.
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onChangeView(null)}
              className="px-4 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white cursor-pointer transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
