import { useState } from 'react';
import { Download, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { exportSharingHistoryCsv, type HistoryCsvRow } from '@/lib/csvExport';
import { formatIstTime } from '@/lib/formatters';
import type { ShareOfferRow, ShareRequestRow } from './useEnergyShare';

interface SharingHistoryCardProps {
  offers: ShareOfferRow[];
  requests: ShareRequestRow[];
}

export function SharingHistoryCard({ offers, requests }: SharingHistoryCardProps) {
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'received' | 'ev'>('all');

  const now = Date.now();
  const cutoff =
    period === 'today'
      ? now - 86_400_000
      : period === '7d'
        ? now - 7 * 86_400_000
        : period === '30d'
          ? now - 30 * 86_400_000
          : 0;

  const combined: HistoryCsvRow[] = [
    ...offers.map((o) => ({
      date: o.created_at,
      direction: 'shared' as const,
      counterparty: o.counterparty_label,
      kw: o.kw,
      duration_min: o.duration_min,
      delivered_kwh: o.delivered_kwh,
      price_per_kwh: o.price_per_kwh,
      amount_rs: o.earned_rs,
      status: o.status,
      note: o.note,
    })),
    ...requests
      .filter((r) => r.direction === 'outgoing')
      .map((r) => ({
        date: r.created_at,
        direction: 'received' as const,
        counterparty: r.counterparty_label,
        kw: r.kw,
        duration_min: r.duration_min,
        delivered_kwh: r.delivered_kwh,
        price_per_kwh: r.price_per_kwh,
        amount_rs: r.paid_rs,
        status: r.status,
        note: r.note,
      })),
  ]
    .filter((row) => new Date(row.date).getTime() >= cutoff)
    .filter((row) => (typeFilter === 'all' ? true : row.direction === typeFilter))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalShared = combined
    .filter((r) => r.direction === 'shared')
    .reduce((s, r) => s + r.delivered_kwh, 0);
  const totalReceived = combined
    .filter((r) => r.direction === 'received')
    .reduce((s, r) => s + r.delivered_kwh, 0);
  const totalEarned = combined
    .filter((r) => r.direction === 'shared')
    .reduce((s, r) => s + r.amount_rs, 0);
  const totalPaid = combined
    .filter((r) => r.direction === 'received')
    .reduce((s, r) => s + r.amount_rs, 0);

  return (
    <Card className="p-5 md:p-6 flex flex-col gap-4 border border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-white">Sharing history</h2>
          <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
            {totalShared.toFixed(1)} kWh shared, {totalReceived.toFixed(1)} kWh received, Rs{' '}
            {totalEarned.toFixed(0)} earned, Rs {totalPaid.toFixed(0)} paid.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportSharingHistoryCsv(combined, period)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-medium text-neutral-200 hover:bg-white/10 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {(
            [
              ['today', 'Today'],
              ['7d', '7 days'],
              ['30d', '30 days'],
              ['all', 'All'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                period === id ? 'bg-white/15 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', 'All'],
              ['shared', 'Shared'],
              ['received', 'Received'],
              ['ev', 'EV stations'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${
                typeFilter === id
                  ? 'bg-white/15 border-white/50 text-white'
                  : 'bg-white/[0.03] border-white/10 text-neutral-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {combined.length === 0 ? (
          <p className="text-xs text-neutral-500 py-6 text-center">
            No sharing history in this filter window.
          </p>
        ) : (
          combined.map((row, idx) => (
            <div
              key={`${row.date}-${idx}`}
              className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-amber-500/15 text-[#fb923c] flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {row.direction === 'shared' ? 'Shared with' : 'Received from'} {row.counterparty}
                  </p>
                  <p className="text-[11px] text-neutral-400">
                    {formatIstTime(new Date(row.date))} · {row.duration_min} min
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <div className="text-right">
                  <p className="text-xs font-semibold text-white">
                    {row.delivered_kwh.toFixed(1)} kWh
                  </p>
                  <p className="text-[11px] text-emerald-400">Rs {row.amount_rs.toFixed(2)}</p>
                </div>
                <Pill tone={row.status === 'done' || row.status === 'accepted' ? 'green' : 'neutral'}>
                  {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
                </Pill>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
