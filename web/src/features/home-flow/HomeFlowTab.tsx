import { useMemo } from 'react';
import { allocateSolarPriority, applyFaultModifier, type FaultMode } from '@/lib/energyMath';
import { useHomeFlow } from './useHomeFlow';
import { HomeFlowStats } from './HomeFlowStats';
import { SolarFlowDiagram } from './SolarFlowDiagram';
import { SolarStoryCard } from './SolarStoryCard';
import { GenerationCharts } from './GenerationCharts';
import { PriorityLadder } from './PriorityLadder';
import { SurplusControls } from './SurplusControls';
import { FaultSimulator } from './FaultSimulator';
import { NeighboursList } from './NeighboursList';

interface HomeFlowTabProps {
  homeId: string | undefined;
  solarCapacityKw: number;
  batteryCapacityKwh: number;
  evKw: number;
  faultMode: FaultMode;
  onChangeFault: (fault: FaultMode) => void;
}

export function HomeFlowTab({
  homeId,
  solarCapacityKw,
  batteryCapacityKwh,
  evKw,
  faultMode,
  onChangeFault,
}: HomeFlowTabProps) {
  const {
    readingsQuery,
    settingsQuery,
    neighboursQuery,
    updateSettingsMutation,
    renameNeighbourMutation,
  } = useHomeFlow(homeId);

  const readings = readingsQuery.data ?? [];
  const latest = readings[readings.length - 1] ?? null;
  const settings = settingsQuery.data;
  const neighbours = useMemo(() => neighboursQuery.data ?? [], [neighboursQuery.data]);
  const source: 'device' | 'estimated' = latest?.source ?? 'estimated';

  const allocation = useMemo(() => {
    const baseSolar = latest && latest.solar_kw > 0.1 ? latest.solar_kw : 5.2;
    const baseHome = latest && latest.home_kw > 0.1 ? latest.home_kw : 1.4;
    const effectiveSolar =
      source === 'estimated' ? applyFaultModifier(baseSolar, faultMode) : baseSolar;
    const neighboursNeed = neighbours.reduce((sum, n) => sum + n.current_need_kw, 0);
    const activeNeighbours = neighbours.filter((n) => n.current_need_kw > 0).length;

    return allocateSolarPriority({
      solarKw: effectiveSolar,
      homeKw: baseHome,
      batteryPercent: latest?.battery_percent ?? 78,
      batteryCapacityKwh,
      reservePercent: settings?.battery_reserve_percent ?? 25,
      shareWithNeighbours: settings?.share_with_neighbours ?? true,
      sendToGrid: settings?.send_to_grid ?? true,
      neighboursTotalNeedKw: neighboursNeed,
      neighboursActiveCount: activeNeighbours,
    });
  }, [latest, source, faultMode, neighbours, batteryCapacityKwh, settings]);

  return (
    <div className="flex flex-col gap-5 pb-16">
      <HomeFlowStats
        allocation={allocation}
        solarCapacityKw={solarCapacityKw}
        source={source}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 flex flex-col gap-5">
          <SolarFlowDiagram allocation={allocation} evKw={evKw} />
          <SolarStoryCard narrative={allocation.narrative} />
          <GenerationCharts readings={readings} faultMode={faultMode} />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <PriorityLadder
            allocation={allocation}
            neighboursActiveCount={neighbours.filter((n) => n.current_need_kw > 0).length}
          />
          <SurplusControls
            shareWithNeighbours={settings?.share_with_neighbours ?? true}
            sendToGrid={settings?.send_to_grid ?? true}
            batteryReservePercent={settings?.battery_reserve_percent ?? 25}
            onUpdate={(patch) => updateSettingsMutation.mutate(patch)}
          />
          <FaultSimulator
            activeFault={faultMode}
            onSelectFault={onChangeFault}
            disabled={source === 'device'}
          />
          <NeighboursList
            neighbours={neighbours}
            totalSharedKw={allocation.toNeighboursKw}
            onRename={(id, display_name) => renameNeighbourMutation.mutate({ id, display_name })}
          />
        </div>
      </div>
    </div>
  );
}
