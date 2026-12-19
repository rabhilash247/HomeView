import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { DateChip } from '@/app/DateChip';
import { useLanguage } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { useHomeQuery } from '@/features/settings/useHomeQuery';
import { useGridStatus } from '@/features/grid-status/useGridStatus';
import { GridStatusCard } from '@/features/grid-status/GridStatusCard';
import { BestTimeChart } from '@/features/grid-status/BestTimeChart';
import { CarbonPredictionChart } from '@/features/grid-status/CarbonPredictionChart';
import { useAppliances } from './useAppliances';
import { AppliancesGrid } from './AppliancesGrid';
import { GridSupportCard } from './GridSupportCard';
import { SavingsCard } from './SavingsCard';
import { ActivityLogCard } from './ActivityLogCard';
import { HomeFlowTab } from '@/features/home-flow/HomeFlowTab';
import type { FaultMode } from '@/lib/energyMath';

type SmartHomeTab = 'appliances' | 'home-flow';

export function SmartHomePage({ activeTab = 'appliances' }: { activeTab?: SmartHomeTab }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [faultMode, setFaultMode] = useState<FaultMode>('none');

  const { data: home } = useHomeQuery();

  const handleChangeFault = (next: FaultMode) => {
    setFaultMode(next);
    if (next !== 'none' && supabase && home?.id) {
      const label = next.replace(/_/g, ' ');
      void supabase.functions.invoke('send-alert', {
        body: {
          home_id: home.id,
          subject: `HomeView Solar Fault Alert: ${label}`,
          message: `CRITICAL: Solar fault (${label}) detected at ${home.name}. Open HomeView → Home Flow to inspect and clear.`,
        },
      });
    }
  };
  const gridStatus = useGridStatus(home?.grid_zone);
  const currentCarbon = gridStatus.data?.current?.carbon_intensity ?? null;

  const { appliancesQuery, activityQuery, savingsQuery, toggleMutation } = useAppliances(
    home?.id,
    currentCarbon
  );

  const appliances = appliancesQuery.data ?? [];
  const evAppliance = appliances.find((a) => a.type === 'ev');
  const evKw = evAppliance?.power_on ? evAppliance.rated_kw : 0;

  const activeSupportKw = appliances
    .filter((a) => a.power_on && a.grid_responsive)
    .reduce((sum, a) => sum + a.rated_kw * 0.1, 0);

  return (
    <div className="max-w-[1440px] mx-auto p-4 md:p-6 lg:p-7 flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
              {activeTab === 'appliances' ? t('appliances.title') : t('homeFlow.title')}
            </h1>
            <p className="text-xs text-neutral-400 mt-0.5">
              {activeTab === 'appliances' ? t('appliances.subtitle') : t('homeFlow.subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/settings/location')}
            className="glass-panel px-3 py-1.5 rounded-2xl border border-white/10 inline-flex items-center gap-2 text-xs text-neutral-200 hover:border-white/25 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {home ? `${home.country === 'India' ? '🇮🇳 ' : ''}${home.city}, ${home.state} (${home.country})` : t('appliances.setLocation')}
            </span>
            <span className="text-white font-semibold">{t('appliances.edit')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <DateChip />
        </div>
      </header>

      {activeTab === 'appliances' && (
        <div className="flex flex-col gap-6 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5">
              <GridStatusCard
                data={gridStatus.data}
                zoneName={home?.state ?? home?.grid_zone ?? 'Grid'}
                isLoading={gridStatus.isLoading}
              />
            </div>
            <div className="lg:col-span-7">
              <BestTimeChart
                forecast={gridStatus.data?.forecast ?? []}
                isLoading={gridStatus.isLoading}
              />
            </div>
          </div>

          <CarbonPredictionChart
            forecast={gridStatus.data?.forecast ?? []}
            isLoading={gridStatus.isLoading}
            isError={gridStatus.isError}
            errorMessage={
              gridStatus.error instanceof Error
                ? gridStatus.error.message
                : gridStatus.data?.message
            }
            onRetry={() => void gridStatus.refetch()}
          />

          <AppliancesGrid
            appliances={appliances}
            isLoading={appliancesQuery.isLoading}
            onToggle={(appliance, field, value) =>
              toggleMutation.mutate({ appliance, field, value })
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            <GridSupportCard
              activeSupportKw={Number(activeSupportKw.toFixed(1))}
              energyShiftedKwh={savingsQuery.data?.energy_shifted_kwh ?? 0}
            />
            <SavingsCard
              co2AvoidedKg={savingsQuery.data?.co2_avoided_kg ?? 0}
              estimatedSavingsRs={savingsQuery.data?.estimated_savings_rs ?? 0}
              treeOffset={savingsQuery.data?.tree_offset ?? 0}
            />
          </div>

          <ActivityLogCard entries={activityQuery.data ?? []} />
        </div>
      )}

      {activeTab === 'home-flow' && (
        <HomeFlowTab
          homeId={home?.id}
          solarCapacityKw={home?.solar_capacity_kw ?? 5.0}
          batteryCapacityKwh={home?.battery_capacity_kwh ?? 10.0}
          evKw={evKw}
          faultMode={faultMode}
          onChangeFault={handleChangeFault}
        />
      )}
    </div>
  );
}
