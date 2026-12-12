import { Card } from '@/components/ui/Card';
import { Slider } from '@/components/ui/Slider';
import { Toggle } from '@/components/ui/Toggle';

interface SurplusControlsProps {
  shareWithNeighbours: boolean;
  sendToGrid: boolean;
  batteryReservePercent: number;
  onUpdate: (patch: {
    share_with_neighbours?: boolean;
    send_to_grid?: boolean;
    battery_reserve_percent?: number;
  }) => void;
}

export function SurplusControls({
  shareWithNeighbours,
  sendToGrid,
  batteryReservePercent,
  onUpdate,
}: SurplusControlsProps) {
  return (
    <Card className="p-5 flex flex-col gap-4 border border-white/10">
      <h2 className="text-[15px] font-semibold text-white">Surplus Controls</h2>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-white">Share with neighbours</p>
          <p className="text-[11px] text-neutral-400">P2P microgrid sharing</p>
        </div>
        <Toggle
          checked={shareWithNeighbours}
          onChange={(val) => onUpdate({ share_with_neighbours: val })}
          tone="purple"
          ariaLabel="Share with neighbours"
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-white">Send extra to grid</p>
          <p className="text-[11px] text-neutral-400">Net feed-in export</p>
        </div>
        <Toggle
          checked={sendToGrid}
          onChange={(val) => onUpdate({ send_to_grid: val })}
          tone="amber"
          ariaLabel="Send extra to grid"
        />
      </div>

      <div className="pt-2 border-t border-white/[0.06] flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-300">Battery reserve threshold</span>
          <span className="font-mono font-semibold text-[#2ee59d] tabular-nums">
            {batteryReservePercent}%
          </span>
        </div>
        <Slider
          value={batteryReservePercent}
          min={20}
          max={85}
          step={5}
          onChange={(val) => onUpdate({ battery_reserve_percent: val })}
          ariaLabel="Battery reserve threshold"
        />
      </div>
    </Card>
  );
}
