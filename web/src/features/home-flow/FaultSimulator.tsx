import { RotateCcw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { FaultMode } from '@/lib/energyMath';

interface FaultSimulatorProps {
  activeFault: FaultMode;
  onSelectFault: (fault: FaultMode) => void;
  disabled: boolean;
}

const FAULTS: Array<{ id: FaultMode; label: string; activeClass: string }> = [
  { id: 'cable_chewed', label: 'Chew main cable', activeClass: 'border-rose-500/60 bg-rose-500/15 text-rose-200' },
  { id: 'string_wire_chewed', label: 'Sever String 1', activeClass: 'border-amber-500/60 bg-amber-500/15 text-amber-200' },
  { id: 'partial_shading', label: 'Partial Shading', activeClass: 'border-sky-500/60 bg-sky-500/15 text-sky-200' },
  { id: 'dirty_panels', label: 'Dirty Panels', activeClass: 'border-white/30 bg-white/15 text-white' },
];

export function FaultSimulator({ activeFault, onSelectFault, disabled }: FaultSimulatorProps) {
  return (
    <Card className="p-5 flex flex-col gap-3 border border-white/10">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-white">Fault Simulator</h2>
        {disabled && (
          <span className="text-[10px] text-neutral-400">Applies to estimated readings only</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {FAULTS.map((f) => {
          const isActive = activeFault === f.id;
          return (
            <button
              key={f.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectFault(f.id)}
              className={`px-3 py-2.5 rounded-xl text-left text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                isActive
                  ? f.activeClass
                  : 'bg-white/[0.03] border-white/[0.08] text-neutral-300 hover:bg-white/[0.07]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelectFault('none')}
        className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs font-semibold text-neutral-200 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Reset &amp; Clear Faults
      </button>
    </Card>
  );
}
