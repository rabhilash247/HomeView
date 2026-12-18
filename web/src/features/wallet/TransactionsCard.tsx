import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Car,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Users,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { NeighbourRow } from '@/features/home-flow/useHomeFlow';
import {
  formatPaiseInr,
  type LedgerEntry,
  type LedgerEntryStatus,
  type TransactionFilter,
  type WalletService,
} from '@/services/wallet';

interface TransactionsCardProps {
  service: WalletService;
  entries: LedgerEntry[];
  neighbours?: NeighbourRow[];
  filter: TransactionFilter;
  hasMore: boolean;
  onChangeFilter: (f: TransactionFilter) => void;
  onShowMore: () => void;
  onToast: (msg: string) => void;
}

const FILTERS: ReadonlyArray<{ id: TransactionFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'earned', label: 'Earned' },
  { id: 'spent', label: 'Spent' },
  { id: 'withdrawals', label: 'Withdrawals' },
];

function statusLabelAndStyle(status: LedgerEntryStatus): {
  label: string;
  className: string;
  Icon: typeof Check;
} {
  switch (status) {
    case 'ready':
      return { label: 'Ready', className: 'bg-[#34c759]/15 text-[#34c759]', Icon: Check };
    case 'pending':
      return { label: 'Coming soon', className: 'bg-[#ffb020]/15 text-[#ffb020]', Icon: Clock };
    case 'processing':
      return { label: 'Processing', className: 'bg-[#60a5fa]/15 text-[#60a5fa]', Icon: Clock };
    case 'sent':
      return { label: 'Sent', className: 'bg-[#34c759]/15 text-[#34c759]', Icon: Check };
    case 'failed':
      return { label: 'Failed', className: 'bg-[#ff453a]/15 text-[#ff453a]', Icon: XCircle };
    case 'returned':
      return { label: 'Returned', className: 'bg-[#60a5fa]/15 text-[#60a5fa]', Icon: RotateCcw };
  }
}

function rowIcon(entry: LedgerEntry) {
  if (entry.kind === 'earn_neighbour' || entry.kind === 'spend_neighbour') {
    return (
      <span className="w-9 h-9 rounded-full bg-[#fb923c]/15 text-[#fb923c] flex items-center justify-center shrink-0">
        <Users className="w-4 h-4" />
      </span>
    );
  }
  if (entry.kind === 'earn_ev') {
    return (
      <span className="w-9 h-9 rounded-full bg-[#22d3ee]/15 text-[#22d3ee] flex items-center justify-center shrink-0">
        <Car className="w-4 h-4" />
      </span>
    );
  }
  if (entry.kind === 'topup') {
    return (
      <span className="w-9 h-9 rounded-full bg-[#34c759]/15 text-[#34c759] flex items-center justify-center shrink-0">
        <Plus className="w-4 h-4" />
      </span>
    );
  }
  if (entry.kind === 'withdrawal_reversal') {
    return (
      <span className="w-9 h-9 rounded-full bg-[#60a5fa]/15 text-[#60a5fa] flex items-center justify-center shrink-0">
        <ArrowDownLeft className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0">
      <ArrowUpRight className="w-4 h-4" />
    </span>
  );
}

function dayGroupLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function TransactionsCard({
  service,
  entries,
  neighbours = [],
  filter,
  hasMore,
  onChangeFilter,
  onShowMore,
  onToast,
}: TransactionsCardProps) {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Dynamically sync any "(House N)" name in transactions with live neighbour nicknames
  const resolvedEntries = useMemo(() => {
    if (neighbours.length === 0) return entries;
    const byHouse = new Map<string, string>();
    for (const n of neighbours) {
      if (n.house_label && n.display_name) {
        byHouse.set(n.house_label.toLowerCase(), n.display_name);
      }
    }
    const replaceHouseName = (text: string) =>
      text.replace(/([A-Za-z][A-Za-z\s]*?)\s*\((House\s+\d+)\)/gi, (full, _oldName, houseLbl) => {
        const live = byHouse.get(String(houseLbl).toLowerCase());
        return live ? `${live} (${houseLbl})` : full;
      });
    return entries.map((e) => ({
      ...e,
      note: replaceHouseName(e.note),
      counterparty: e.counterparty ? replaceHouseName(e.counterparty) : e.counterparty,
    }));
  }, [entries, neighbours]);

  const grouped = useMemo(() => {
    const groups: Array<{ day: string; items: LedgerEntry[] }> = [];
    const map = new Map<string, LedgerEntry[]>();
    for (const e of resolvedEntries) {
      const label = dayGroupLabel(e.createdAt);
      const arr = map.get(label) ?? [];
      arr.push(e);
      map.set(label, arr);
    }
    map.forEach((items, day) => groups.push({ day, items }));
    return groups;
  }, [resolvedEntries]);

  const handleExportCsv = async () => {
    try {
      const csv = await service.exportCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `homeview-wallet-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('CSV downloaded.');
    } catch {
      onToast('Could not download CSV.');
    }
  };

  const handleCopyReceipt = async (entry: LedgerEntry) => {
    const sign = entry.direction === 'credit' ? '+' : '-';
    const text = [
      `HomeView Receipt (${entry.id.slice(-8).toUpperCase()})`,
      `${entry.note}: ${sign}${formatPaiseInr(entry.amountPaise)}`,
      `Date: ${new Date(entry.createdAt).toLocaleString('en-IN')}`,
      entry.kwhDelivered ? `Energy: ${entry.kwhDelivered.toFixed(2)} kWh at Rs ${entry.pricePerKwhRs?.toFixed(2) ?? '2.90'}/kWh` : '',
      `Status: ${statusLabelAndStyle(entry.status).label}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      onToast('Receipt copied.');
    } catch {
      onToast('Could not copy receipt.');
    }
  };

  return (
    <Card variant="surface" className="p-5 border border-white/10 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">Transactions</h2>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter transactions">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeFilter(f.id)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-black border-white font-semibold'
                  : 'bg-white/[0.04] border-white/10 text-neutral-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-neutral-400 py-8 text-center">
          No money movement yet. Share energy to start earning.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {grouped.map((group) => (
            <div key={group.day} className="flex flex-col gap-1">
              <p className="text-[11px] font-medium text-neutral-500 px-1 pb-1">{group.day}</p>
              <div className="divide-y divide-white/[0.06]">
                {group.items.map((entry) => {
                  const isOpen = expandedId === entry.id;
                  const st = statusLabelAndStyle(entry.status);
                  const StatusIcon = st.Icon;
                  const isCredit = entry.direction === 'credit';
                  const timeStr = new Date(entry.createdAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div key={entry.id} className="py-1">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedId(isOpen ? null : entry.id)}
                        className="w-full py-2.5 px-2 rounded-xl hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {rowIcon(entry)}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-white truncate">{entry.note}</p>
                            <p className="text-[11px] text-neutral-400 mt-0.5">{timeStr}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium ${st.className}`}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {st.label}
                          </span>
                          <span
                            className={`text-xs font-semibold tabular-nums min-w-[74px] text-right ${
                              isCredit ? 'text-[#34c759]' : 'text-white'
                            }`}
                          >
                            {isCredit ? '+' : '-'}
                            {formatPaiseInr(entry.amountPaise)}
                          </span>
                        </div>
                      </button>

                      {/* Inline receipt */}
                      {isOpen && (
                        <div className="mt-1 mb-2 mx-2 p-4 rounded-2xl bg-[#121314] border border-white/10 text-xs flex flex-col gap-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-neutral-400">
                              Reference:{' '}
                              <strong className="text-white">{entry.id.slice(-8).toUpperCase()}</strong>
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px] text-neutral-300">
                            <div>
                              <span className="text-neutral-500">Date &amp; time: </span>
                              {new Date(entry.createdAt).toLocaleString('en-IN')}
                            </div>
                            {entry.counterparty && (
                              <div>
                                <span className="text-neutral-500">With: </span>
                                {entry.counterparty}
                              </div>
                            )}
                            {entry.kwhDelivered !== undefined && (
                              <div>
                                <span className="text-neutral-500">Energy delivered: </span>
                                {entry.kwhDelivered.toFixed(2)} kWh
                              </div>
                            )}
                            {entry.pricePerKwhRs !== undefined && (
                              <div>
                                <span className="text-neutral-500">Price: </span>
                                Rs {entry.pricePerKwhRs.toFixed(2)} / kWh
                              </div>
                            )}
                            <div>
                              <span className="text-neutral-500">Status: </span>
                              {st.label}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => handleCopyReceipt(entry)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11.5px] text-white cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy receipt
                            </button>
                            {entry.energyShareId && (
                              <button
                                type="button"
                                onClick={() => navigate(`/share?history=${encodeURIComponent(entry.energyShareId!)}`)}
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-[11.5px] text-[#60a5fa] hover:text-white cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                View in Energy Share
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              type="button"
              onClick={onShowMore}
              className="w-full min-h-[44px] rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-neutral-200 cursor-pointer"
            >
              Show more
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
