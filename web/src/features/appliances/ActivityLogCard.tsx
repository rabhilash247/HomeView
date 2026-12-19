import { History } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { getCarbonColor } from '@/lib/colorScales';
import { formatIstTime } from '@/lib/formatters';
import { useLanguage } from '@/lib/i18n';
import type { ActivityLogRow } from './useAppliances';

interface ActivityLogCardProps {
  entries: ActivityLogRow[];
}

export function ActivityLogCard({ entries }: ActivityLogCardProps) {
  const { t } = useLanguage();
  return (
    <Card className="p-5 flex flex-col gap-3.5 border border-white/10">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-[15px] font-semibold text-white">{t('activity.title')}</h2>
            <History className="w-4 h-4 text-neutral-400" />
          </div>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            {t('activity.subtitle')}
          </p>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-white/[0.06] border border-white/10 text-neutral-300 tabular-nums">
          {entries.length} entries
        </span>
      </div>

      <div className="max-h-[220px] overflow-y-auto custom-scrollbar flex flex-col gap-2 pr-1">
        {entries.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">{t('activity.empty')}</p>
        ) : (
          entries.map((entry) => {
            const intensity = entry.carbon_intensity ?? 250;
            const color = getCarbonColor(intensity);
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.05]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-[11px] text-neutral-400 tabular-nums shrink-0">
                    {formatIstTime(new Date(entry.created_at))}
                  </span>
                  <span className="text-xs text-neutral-200 truncate">{entry.action}</span>
                </div>
                {entry.carbon_intensity !== null && (
                  <span className="px-2 py-0.5 rounded-lg bg-white/[0.06] text-[11px] text-neutral-300 tabular-nums shrink-0">
                    {Math.round(entry.carbon_intensity)} g
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
