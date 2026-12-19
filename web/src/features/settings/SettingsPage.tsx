import { useNavigate, useParams } from 'react-router-dom';
import { useGridStatus } from '@/features/grid-status/useGridStatus';
import { useHomeQuery } from './useHomeQuery';
import { LocationSettingsSection } from './LocationSettingsSection';
import { HomeLinkSettingsSection } from './HomeLinkSettingsSection';
import { AccountSettingsSection } from './AccountSettingsSection';
import { useLanguage, type TranslationKey } from '@/lib/i18n';

export type SettingsSection = 'location' | 'homelink' | 'account';

const ACCESS_ITEMS: ReadonlyArray<{ id: SettingsSection; labelKey: TranslationKey }> = [
  { id: 'location', labelKey: 'settings.location' },
  { id: 'homelink', labelKey: 'settings.homeLink' },
  { id: 'account', labelKey: 'settings.account' },
];

function resolveSection(raw: string | undefined): SettingsSection {
  if (raw === 'homelink' || raw === 'account' || raw === 'location') {
    return raw;
  }
  return 'location';
}

export function SettingsPage() {
  const { t } = useLanguage();
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const activeSection = resolveSection(section);

  const { data: home } = useHomeQuery();
  const gridStatus = useGridStatus(home?.grid_zone);
  const currentCarbon = gridStatus.data?.current?.carbon_intensity ?? null;

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 lg:p-8 pb-24">
      <h1 className="text-2xl font-semibold text-white tracking-tight mb-6">{t('settings.title')}</h1>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        <nav aria-label="Settings sections" className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-neutral-500 px-3 mb-1">{t('settings.access')}</span>
          {ACCESS_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(`/settings/${item.id}`)}
                className={`text-left px-3.5 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${isActive
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
                  }`}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </nav>

        <div>
          {activeSection === 'location' && (
            <LocationSettingsSection home={home} carbonIntensity={currentCarbon} />
          )}
          {activeSection === 'homelink' && <HomeLinkSettingsSection home={home} />}
          {activeSection === 'account' && <AccountSettingsSection />}
        </div>
      </div>
    </div>
  );
}
