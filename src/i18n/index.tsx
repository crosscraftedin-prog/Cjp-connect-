import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AppLanguage } from '../shared/types.ts';
import { te, type TranslationDictionary } from './te.ts';
import { en } from './en.ts';
import { hi } from './hi.ts';

const DICTIONARIES: Record<AppLanguage, TranslationDictionary> = { te, en, hi };

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'te',
  setLang: () => undefined,
  t: te,
});

const STORAGE_KEY = 'cjp_jh_language';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'te';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'te' || saved === 'en' || saved === 'hi') return saved;
    return 'te';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage restrictions
    }
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang: setLangState,
      t: DICTIONARIES[lang] ?? te,
    }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function getLocalizedName(
  item: { nameTe: string; nameEn: string; nameHi?: string } | undefined,
  lang: AppLanguage
): string {
  if (!item) return '';
  if (lang === 'te') return item.nameTe;
  if (lang === 'hi') return item.nameHi || item.nameEn;
  return item.nameEn;
}
