import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import type { PriorityAllocation } from '@/lib/energyMath';

interface PriorityLadderProps {
  allocation: PriorityAllocation;
  neighboursActiveCount: number;
}

export function PriorityLadder({ allocation, neighboursActiveCount }: PriorityLadderProps) {
  const steps = [
    {
      title: '1. Home use',
      kw: allocation.homeKw,
      active: allocation.homeKw > 0.05,
      desc: `Powering ${allocation.homeKw.toFixed(1)} kW of your home's direct electrical load.`,
    },
    {
      title: '2. Battery',
      kw: allocation.toBatteryKw > 0.05 ? allocation.toBatteryKw : allocation.fromBatteryKw,
      active: allocation.toBatteryKw > 0.05 || allocation.fromBatteryKw > 0.05,
      desc:
        allocation.toBatteryKw > 0.05
          ? `Charging battery with ${allocation.toBatteryKw.toFixed(1)} kW (${Math.round(allocation.batteryPercent)}% full).`
          : `Battery at ${Math.round(allocation.batteryPercent)}% reserve.`,
    },
    {
      title: '3. Neighbours',
      kw: allocation.toNeighboursKw,
      active: allocation.toNeighboursKw > 0.05,
      desc:
        allocation.toNeighboursKw > 0.05
          ? `Sharing ${allocation.toNeighboursKw.toFixed(2)} kW with ${neighboursActiveCount} nearby neighbours.`
          : 'No surplus shared with neighbours right now.',
    },
    {
      title: '4. Grid export',
      kw: allocation.toGridKw,
      active: allocation.toGridKw > 0.05,
      desc:
        allocation.toGridKw > 0.05
          ? `Exporting ${allocation.toGridKw.toFixed(1)} kW to the utility grid.`
          : 'No surplus left to export to the grid.',
    },
    {
      title: '5. Reduce generation',
      kw: allocation.reducedKw,
      active: allocation.reducedKw > 0.05,
      desc:
        allocation.reducedKw > 0.05
          ? `Curtailing ${allocation.reducedKw.toFixed(1)} kW excess solar.`
          : 'Zero curtailment. All solar output is utilized.',
    },
  ];

  return (
    <Card className="p-5 flex flex-col gap-3 border border-white/10">
      <h2 className="text-[15px] font-semibold text-white">Priority Flow Ladder</h2>
      <div className="flex flex-col gap-2.5">
        {steps.map((step) => (
          <div
            key={step.title}
            className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex flex-col gap-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-white">{step.title}</span>
              <div className="flex items-center gap-2">
                {step.kw > 0.01 && (
                  <span className="text-xs font-semibold text-neutral-200 tabular-nums">
                    {step.kw.toFixed(1)} kW
                  </span>
                )}
                <Pill tone={step.active ? 'green' : 'neutral'}>
                  {step.active ? 'Active' : 'Idle'}
                </Pill>
              </div>
            </div>
            <p className="text-[11px] text-neutral-400">{step.desc}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
