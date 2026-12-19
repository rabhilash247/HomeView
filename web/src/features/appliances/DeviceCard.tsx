import { Fan, Flame, Lightbulb, Shirt, Sparkles, Waves, Wind, Zap } from 'lucide-react';
import { translateDeviceName, useLanguage } from '@/lib/i18n';
import type { ApplianceRow } from './useAppliances';

interface DeviceCardProps {
  appliance: ApplianceRow;
  onToggle: (field: 'power_on' | 'auto_mode' | 'grid_responsive', value: boolean) => void;
}

function ApplianceIcon({ type }: { type: string }) {
  switch (type) {
    case 'ev':
      return <Zap className="w-5 h-5 text-emerald-400" />;
    case 'heater':
      return <Flame className="w-5 h-5 text-amber-400" />;
    case 'washer':
      return <Shirt className="w-5 h-5 text-cyan-400" />;
    case 'dishwasher':
      return <Sparkles className="w-5 h-5 text-sky-400" />;
    case 'ac':
      return <Wind className="w-5 h-5 text-[#60a5fa]" />;
    case 'light':
      return <Lightbulb className="w-5 h-5 text-amber-300" />;
    case 'fan':
      return <Fan className="w-5 h-5 text-sky-300" />;
    default:
      return <Waves className="w-5 h-5 text-teal-400" />;
  }
}

export function DeviceCard({ appliance, onToggle }: DeviceCardProps) {
  const { t } = useLanguage();
  const displayName = translateDeviceName(appliance.type, appliance.name, t);
  return (
    <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border border-white/10 hover:border-white/20 transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/[0.08] flex items-center justify-center shrink-0 shadow-inner">
            <ApplianceIcon type={appliance.type} />
          </div>
          <div className="min-w-0">
            <h4 className="text-[13.5px] font-semibold text-white leading-tight truncate">
              {displayName}
            </h4>
            <span className="text-[11px] font-mono text-neutral-400 mt-0.5 block">
              {appliance.rated_kw} kW
            </span>
          </div>
        </div>

        {appliance.power_on ? (
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10.5px] font-semibold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {t('appliances.on')}
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-neutral-400 text-[10.5px] font-medium">
            {t('appliances.off')}
          </span>
        )}
      </div>

      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11.5px] text-neutral-300 font-medium">{t('appliances.power')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={appliance.power_on}
            aria-label={`Toggle ${appliance.name} power`}
            onClick={() => onToggle('power_on', !appliance.power_on)}
            className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
              appliance.power_on ? 'bg-[#2ee59d]' : 'bg-white/20'
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded-full bg-white shadow-md absolute top-[3px] transition-all ${
                appliance.power_on ? 'left-[18px]' : 'left-[3px]'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-neutral-400 font-medium">{t('appliances.auto')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={appliance.auto_mode}
            aria-label={`Toggle ${appliance.name} auto mode`}
            onClick={() => onToggle('auto_mode', !appliance.auto_mode)}
            className={`w-8 h-[18px] rounded-full transition-colors relative cursor-pointer ${
              appliance.auto_mode ? 'bg-[#60a5fa]' : 'bg-white/15'
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full bg-white shadow-md absolute top-[3px] transition-all ${
                appliance.auto_mode ? 'left-[16px]' : 'left-[3px]'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-neutral-400 font-medium">{t('appliances.gridResp')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={appliance.grid_responsive}
            aria-label={`Toggle ${appliance.name} grid response`}
            onClick={() => onToggle('grid_responsive', !appliance.grid_responsive)}
            className={`w-8 h-[18px] rounded-full transition-colors relative cursor-pointer ${
              appliance.grid_responsive ? 'bg-teal-500' : 'bg-white/15'
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full bg-white shadow-md absolute top-[3px] transition-all ${
                appliance.grid_responsive ? 'left-[16px]' : 'left-[3px]'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
