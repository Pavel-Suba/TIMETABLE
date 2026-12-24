import type { DayOfWeek } from '../types/models';

export const DAY_NAMES_SHORT: Record<DayOfWeek, string> = {
  1: 'Po',
  2: 'Út',
  3: 'St',
  4: 'Čt',
  5: 'Pá',
  6: 'So',
  7: 'Ne',
};

export const DAY_NAMES_FULL: Record<DayOfWeek, string> = {
  1: 'Pondělí',
  2: 'Úterý',
  3: 'Středa',
  4: 'Čtvrtek',
  5: 'Pátek',
  6: 'Sobota',
  7: 'Neděle',
};

export const MONTH_NAMES_CZ = [
  'Leden',
  'Únor',
  'Březen',
  'Duben',
  'Květen',
  'Červen',
  'Červenec',
  'Srpen',
  'Září',
  'Říjen',
  'Listopad',
  'Prosinec',
];

export const MONTH_NAMES_GENITIVE_CZ = [
  'ledna',
  'února',
  'března',
  'dubna',
  'května',
  'června',
  'července',
  'srpna',
  'září',
  'října',
  'listopadu',
  'prosince',
];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseDateISO(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateISO: string, days: number): string {
  const date = parseDateISO(dateISO);
  date.setDate(date.getDate() + days);
  return formatDateISO(date);
}

export function diffDays(fromISO: string, toISO: string): number {
  const a = parseDateISO(fromISO);
  const b = parseDateISO(toISO);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDayOfWeek(dateISO: string): DayOfWeek {
  const jsDay = parseDateISO(dateISO).getDay(); // 0 = Sun, 1 = Mon..
  return (jsDay === 0 ? 7 : jsDay) as DayOfWeek;
}

export function getWeekStartISO(dateISO: string): string {
  const dow = getDayOfWeek(dateISO);
  return addDays(dateISO, -(dow - 1));
}

export function getWeekDates(weekStartISO: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartISO, i));
}

export function formatCzechDayDate(dateISO: string): string {
  const d = parseDateISO(dateISO);
  const dow = getDayOfWeek(dateISO);
  return `${DAY_NAMES_FULL[dow]} ${d.getDate()}. ${MONTH_NAMES_GENITIVE_CZ[d.getMonth()]}`;
}

export function formatShortDayMonth(dateISO: string): string {
  const d = parseDateISO(dateISO);
  return `${d.getDate()}. ${d.getMonth() + 1}.`;
}

export function formatWeekRange(weekStartISO: string): string {
  const endISO = addDays(weekStartISO, 6);
  const start = parseDateISO(weekStartISO);
  const end = parseDateISO(endISO);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}.–${end.getDate()}. ${MONTH_NAMES_GENITIVE_CZ[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()}. ${MONTH_NAMES_GENITIVE_CZ[start.getMonth()]} – ${end.getDate()}. ${MONTH_NAMES_GENITIVE_CZ[end.getMonth()]} ${end.getFullYear()}`;
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export interface MonthCell {
  dateISO: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthGrid(year: number, monthZeroBased: number): MonthCell[] {
  const firstDay = new Date(year, monthZeroBased, 1, 12, 0, 0, 0);
  const firstISO = formatDateISO(firstDay);
  const gridStart = getWeekStartISO(firstISO);
  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const iso = addDays(gridStart, i);
    const d = parseDateISO(iso);
    cells.push({
      dateISO: iso,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthZeroBased && d.getFullYear() === year,
    });
  }
  // Pokud poslední řádek (index 35..41) neobsahuje žádný den z aktuálního měsíce, zkrátíme na 35 buněk
  const lastRowHasCurrent = cells.slice(35).some((c) => c.inCurrentMonth);
  return lastRowHasCurrent ? cells : cells.slice(0, 35);
}

/**
 * Zkusí vyčíst čas z volného textu jako "cca 19:00", "8:30" nebo "17.30".
 */
export function parseSuggestedTime(label?: string): { hours: number; minutes: number } | null {
  if (!label) return null;
  const match = label.match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}
