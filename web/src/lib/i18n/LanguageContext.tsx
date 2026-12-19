import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  EN_TRANSLATIONS,
  TRANSLATIONS,
  type AppLanguage,
  type TranslationKey,
} from './translations';
import { applyDomTranslation } from './domTranslator';

const STORAGE_KEY = 'homeview_lang';

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'te' || saved === 'kn') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(readInitialLanguage);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;

    const root = document.getElementById('root') ?? document.body;
    let rafId: number | null = null;
    let applying = false;

    const run = () => {
      rafId = null;
      if (applying) return;
      applying = true;
      try {
        applyDomTranslation(root, language);
      } finally {
        applying = false;
      }
    };

    run();

    const observer = new MutationObserver(() => {
      if (applying || rafId !== null) return;
      rafId = window.requestAnimationFrame(run);
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const dict = TRANSLATIONS[language] ?? EN_TRANSLATIONS;
      let text = dict[key] ?? EN_TRANSLATIONS[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [language]
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      setLanguage: () => {},
      t: (key, vars) => {
        let text: string = EN_TRANSLATIONS[key] ?? key;
        if (vars) {
          for (const [k, v] of Object.entries(vars)) {
            text = text.replace(`{${k}}`, String(v));
          }
        }
        return text;
      },
    };
  }
  return ctx;
}
