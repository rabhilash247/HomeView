import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  HelpCircle,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Share2,
  SlidersHorizontal,
  Sun,
  Wallet,
  Zap,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/app/AuthProvider';
import { useTheme } from '@/app/ThemeProvider';
import { LANGUAGE_OPTIONS, useLanguage } from '@/lib/i18n';
import { getInitials } from '@/lib/formatters';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  displayName: string;
  onOpenAuth: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  displayName,
  onOpenAuth,
}: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme: themeChoice, setTheme: setThemeChoice } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const menuRef = useRef<HTMLDivElement>(null);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [menuOpen]);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label="Expand sidebar"
        className="fixed left-0 top-1/2 -translate-y-1/2 z-40 p-2 rounded-r-xl bg-[#18191b] border border-l-0 border-white/10 text-neutral-300 hover:text-white cursor-pointer"
      >
        <PanelLeftOpen className="w-4 h-4" />
      </button>
    );
  }

  const label = displayName || user?.email?.split('@')[0] || 'Abhi lash';
  const email = user?.email ?? 'account@homeview.local';

  return (
    <aside className="fixed inset-y-0 left-0 z-30 w-[240px] bg-[#121314] border-r border-white/[0.06] flex flex-col justify-between select-none">
      <div>
        <div className="h-16 px-4 flex items-center">
          <Logo />
        </div>

        <nav className="px-3 flex flex-col gap-1" aria-label="Primary navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>{t('nav.appliances')}</span>
          </NavLink>

          <NavLink
            to="/home-flow"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <Zap className="w-4 h-4 shrink-0 text-[#2ee59d]" />
            <span>{t('nav.homeFlow')}</span>
          </NavLink>

          <NavLink
            to="/share"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>{t('nav.energyShare')}</span>
          </NavLink>

          <NavLink
            to="/wallet"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span>{t('nav.wallet')}</span>
          </NavLink>
        </nav>
      </div>

      <div ref={menuRef} className="relative p-3 border-t border-white/[0.06] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4" />
            <span>{t('nav.resources')}</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-white/[0.04]">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              {getInitials(label)}
            </span>
            <span className="text-[13px] font-medium text-neutral-200 truncate">{label}</span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-200 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* Exact EnergyMaps Profile Popover */}
        {menuOpen && (
          <div className="absolute bottom-[58px] left-2.5 right-2.5 z-50 rounded-2xl bg-[#18191b] border border-white/10 shadow-[0_16px_48px_rgba(0,0,0,0.75)] overflow-hidden">
            <div className="px-3.5 py-3 border-b border-white/[0.08]">
              <p className="text-[13px] font-semibold text-white truncate">{label}</p>
              <p className="text-[11px] text-neutral-400 truncate mt-0.5">{email}</p>
            </div>

            <div className="p-1.5 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/settings');
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] text-neutral-200 hover:bg-white/[0.06] cursor-pointer"
              >
                <span>{t('nav.settings')}</span>
                <Settings className="w-4 h-4 text-neutral-400" />
              </button>

              <div className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] text-neutral-200">
                <span>{t('nav.theme')}</span>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.06] border border-white/[0.08]">
                  {(
                    [
                      ['light', Sun],
                      ['dark', Moon],
                      ['system', Monitor],
                    ] as const
                  ).map(([id, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeChoice(id)}
                      aria-label={`${id} theme`}
                      className={`p-1 rounded-md cursor-pointer ${
                        themeChoice === id ? 'bg-white/15 text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12.5px] text-neutral-200">
                <span className="shrink-0">{t('nav.language')}</span>
                <div
                  role="group"
                  aria-label="Language preference"
                  data-no-translate="true"
                  className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.06] border border-white/[0.08]"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLanguage(opt.id)}
                      aria-pressed={language === opt.id}
                      title={opt.nativeLabel}
                      className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                        language === opt.id
                          ? 'bg-white/15 text-white'
                          : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  if (user) {
                    await signOut();
                  } else {
                    onOpenAuth();
                  }
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] text-neutral-200 hover:bg-white/[0.06] cursor-pointer"
              >
                <span>{user ? t('nav.logOut') : t('nav.signIn')}</span>
                <LogOut className="w-4 h-4 text-neutral-400" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
