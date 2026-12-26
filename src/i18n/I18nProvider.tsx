import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ACCENT_LABELS_I18N,
  DAY_NAMES_FULL_I18N,
  DAY_NAMES_SHORT_I18N,
  ICON_LABELS_I18N,
  MONTH_NAMES_I18N,
  TRANSLATIONS,
  localizeBandHint,
  localizeBandLabel,
  type AppLanguage,
} from './translations';
import { formatLocalizedDayDate, formatLocalizedWeekRange } from '../utils/dates';
import { I18nContext, type I18nContextValue } from './I18nContext';

const LANG_STORAGE_KEY = 'zivy_rozvrh_lang_v1';

function loadInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'cs') return saved;
  } catch {
    // ignore storage errors
  }
  return 'cs';
}

export function I18nProvider({
  children,
  initialLang,
}: {
  children: ReactNode;
  initialLang?: AppLanguage;
}) {
  const [lang, setLangState] = useState<AppLanguage>(() => initialLang ?? loadInitialLanguage());

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title =
        lang === 'en'
          ? 'Living Timetable — Family Planner & AI Assistant'
          : 'Živý Rozvrh — Rodinný plánovač & AI Plánovač';
    }
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: (key) => TRANSLATIONS[lang][key],
      dayShort: (dow) => DAY_NAMES_SHORT_I18N[lang][dow],
      dayFull: (dow) => DAY_NAMES_FULL_I18N[lang][dow],
      monthName: (monthIndex) => MONTH_NAMES_I18N[lang][monthIndex] ?? '',
      formatDayDate: (dateISO) => formatLocalizedDayDate(dateISO, lang),
      formatWeekRange: (weekStartISO) => formatLocalizedWeekRange(weekStartISO, lang),
      bandLabel: (band) => localizeBandLabel(band, lang),
      bandHint: (band) => localizeBandHint(band, lang),
      iconLabel: (icon) => ICON_LABELS_I18N[lang][icon],
      accentLabel: (accent) => ACCENT_LABELS_I18N[lang][accent],
    }),
    [lang, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
