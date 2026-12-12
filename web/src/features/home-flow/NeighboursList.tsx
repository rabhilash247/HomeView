import { useState } from 'react';
import { Check, Pencil, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { NeighbourRow } from './useHomeFlow';

interface NeighboursListProps {
  neighbours: NeighbourRow[];
  totalSharedKw: number;
  onRename: (id: string, displayName: string) => void;
}

export function NeighboursList({ neighbours, totalSharedKw, onRename }: NeighboursListProps) {
  const [editing, setEditing] = useState(false);
  const totalNeed = neighbours.reduce((sum, n) => sum + n.current_need_kw, 0);

  return (
    <Card className="p-5 flex flex-col gap-3 border border-white/10">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-white">Neighbours on Solar Link</h2>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
            <Users className="w-3.5 h-3.5" />
            {neighbours.length} connected
          </span>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
              editing
                ? 'bg-white text-black hover:bg-neutral-200'
                : 'bg-white/[0.06] border border-white/10 text-neutral-200 hover:bg-white/10'
            }`}
          >
            {editing ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
            {editing ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {neighbours.map((n) => {
          const shareKw =
            totalNeed > 0 && n.current_need_kw > 0
              ? (n.current_need_kw / totalNeed) * totalSharedKw
              : 0;

          return (
            <div
              key={n.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
            >
              {editing ? (
                <>
                  <span className="w-7 h-7 rounded-full bg-white/[0.08] text-xs font-semibold text-neutral-200 flex items-center justify-center shrink-0">
                    {n.display_name.slice(0, 1).toUpperCase()}
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    defaultValue={n.display_name}
                    aria-label={`Nickname for ${n.house_label}`}
                    onChange={(e) => {
                      const trimmed = e.target.value.trim();
                      if (trimmed) onRename(n.id, trimmed);
                    }}
                    className="flex-1 min-w-0 h-8 px-3 rounded-lg bg-black/30 border border-white/15 text-xs text-white focus:outline-none focus:border-white/40"
                  />
                  <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                    ({n.house_label})
                  </span>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-white/[0.08] text-xs font-semibold text-neutral-200 flex items-center justify-center shrink-0">
                      {n.display_name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {n.display_name} ({n.house_label})
                      </p>
                      <p className="text-[10px] text-neutral-500">{n.distance_m}m away</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-xs font-semibold text-white">{shareKw.toFixed(1)} kW</p>
                    <p
                      className={`text-[10px] ${
                        n.current_need_kw > 0 ? 'text-amber-400' : 'text-neutral-500'
                      }`}
                    >
                      {n.current_need_kw > 0 ? `need: ${n.current_need_kw.toFixed(1)} kW` : 'no need'}
                    </p>
                  </div>
                </>
              )}
            </div>
          );
        })}
        {neighbours.length === 0 && (
          <p className="text-xs text-neutral-500 py-4 text-center">No neighbours connected yet.</p>
        )}
      </div>
    </Card>
  );
}
