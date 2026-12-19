import { IndianRupee, Leaf, Trees, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { useLanguage } from '@/lib/i18n';

interface SavingsCardProps {
  co2AvoidedKg: number;
  estimatedSavingsRs: number;
  treeOffset: number;
}

export function SavingsCard({
  co2AvoidedKg,
  estimatedSavingsRs,
  treeOffset,
}: SavingsCardProps) {
  const { t } = useLanguage();
  return (
    <Card className="p-5 flex flex-col justify-between gap-4 border border-white/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-[15px] font-semibold text-white">{t('savings.title')}</h2>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            {t('savings.subtitle')}
          </p>
        </div>
        <Pill tone="green">Last 7 Days</Pill>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Leaf className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('savings.co2Avoided')}</span>
          </div>
          <p className="text-lg font-bold text-white mt-2 tabular-nums">
            {co2AvoidedKg.toFixed(1)}{' '}
            <span className="text-xs font-normal text-neutral-400">kg</span>
          </p>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <IndianRupee className="w-3.5 h-3.5 text-amber-400" />
            <span>{t('savings.estSavings')}</span>
          </div>
          <p className="text-lg font-bold text-white mt-2 tabular-nums">
            Rs {estimatedSavingsRs.toFixed(0)}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Trees className="w-3.5 h-3.5 text-teal-400" />
            <span>{t('savings.treesOffset')}</span>
          </div>
          <p className="text-lg font-bold text-white mt-2 tabular-nums">
            {treeOffset.toFixed(1)}{' '}
            <span className="text-xs font-normal text-neutral-400">tree-mo</span>
          </p>
        </div>
      </div>

      <p className="text-[11px] text-neutral-400">
        Equivalent to absorbing carbon equal to {treeOffset.toFixed(1)} mature tree-months.
      </p>
    </Card>
  );
}
