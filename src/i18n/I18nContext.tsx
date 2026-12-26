import { createContext, useContext } from 'react';
import type { AccentColor, DayOfWeek, IconKey, TimeBand } from '../types/models';
import type { AppLanguage, TranslationKey } from './translations';

export interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: (key: TranslationKey) => string;
  dayShort: (dow: DayOfWeek) => string;
  dayFull: (dow: DayOfWeek) => string;
  monthName: (monthIndex: number) => string;
  formatDayDate: (dateISO: string) => string;
  formatWeekRange: (weekStartISO: string) => string;
  bandLabel: (band: Pick<TimeBand, 'id' | 'label'>) => string;
  bandHint: (band: Pick<TimeBand, 'id' | 'hint'>) => string;
  iconLabel: (icon: IconKey) => string;
  accentLabel: (accent: AccentColor) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
