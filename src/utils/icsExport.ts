import type { FamilyProfile, ScheduleItem } from '../types/models';
import { parseDateISO, parseSuggestedTime } from './dates';

const BAND_FALLBACK_HOURS: Record<string, number> = {
  morning: 7,
  forenoon: 10,
  afternoon: 15,
  evening: 19,
};

function escapeICSText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function formatICSLocalDateTime(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

/**
 * Vygeneruje RFC 5545 .ics soubor s naplánovanými bloky, doporučenou délkou,
 * odkazem (Duolingo / Databricks / studijní web) a 10min připomínkou.
 * Po importu do Android Kalendáře se události zobrazí i na běžných chytrých hodinkách.
 */
export function buildICSContent(
  profile: FamilyProfile,
  items: ScheduleItem[],
  calendarTitle = `Živý Rozvrh — ${profile.name}`
): string {
  const nowStamp = formatICSLocalDateTime(new Date());
  const bandIndexMap = new Map(profile.timeBands.map((b, idx) => [b.id, idx]));

  // Sledujeme kolikátý blok v daném dni a pásmu to je, aby se události nepřekrývaly
  const slotCounter = new Map<string, number>();

  const events = items
    .filter((item) => item.status !== 'skipped')
    .map((item) => {
      const parsedTime = parseSuggestedTime(item.suggestedTimeLabel);
      const baseDate = parseDateISO(item.date);
      const slotKey = `${item.date}_${item.bandId}`;
      const offsetIndex = slotCounter.get(slotKey) ?? 0;
      slotCounter.set(slotKey, offsetIndex + 1);

      let startHours: number;
      let startMinutes: number;

      if (parsedTime) {
        startHours = parsedTime.hours;
        startMinutes = parsedTime.minutes;
      } else {
        const bandOrder = bandIndexMap.get(item.bandId) ?? 0;
        const fallbackBase =
          BAND_FALLBACK_HOURS[item.bandId] ?? Math.min(20, 8 + bandOrder * 3);
        const totalMin = fallbackBase * 60 + offsetIndex * 45;
        startHours = Math.min(22, Math.floor(totalMin / 60));
        startMinutes = totalMin % 60;
      }

      const start = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate(),
        startHours,
        startMinutes,
        0
      );
      const end = new Date(start.getTime() + Math.max(5, item.recommendedMinutes) * 60000);

      const bandLabel =
        profile.timeBands.find((b) => b.id === item.bandId)?.label ?? item.bandId;

      const descriptionLines = [
        `Pásmo: ${bandLabel}`,
        `Doporučená délka: ${item.recommendedMinutes} min`,
        item.isReview ? `Chytré opakování #${item.reviewStep ?? 1}` : null,
        item.note ? `Poznámka: ${item.note}` : null,
        item.launchUrl ? `Odkaz: ${item.launchUrl}` : null,
      ].filter(Boolean);

      const summaryPrefix = item.isReview ? '↻ Opakování: ' : '';
      const lines = [
        'BEGIN:VEVENT',
        `UID:${item.id}@zivy-rozvrh.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatICSLocalDateTime(start)}`,
        `DTEND:${formatICSLocalDateTime(end)}`,
        `SUMMARY:${escapeICSText(`${summaryPrefix}${item.title} (${item.recommendedMinutes} min)`)}`,
        `DESCRIPTION:${escapeICSText(descriptionLines.join('\n'))}`,
        item.launchUrl ? `URL:${item.launchUrl}` : null,
        'BEGIN:VALARM',
        'TRIGGER:-PT10M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeICSText(`Za 10 min: ${item.title}`)}`,
        'END:VALARM',
        'END:VEVENT',
      ].filter(Boolean);

      return lines.join('\r\n');
    });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zivy Rozvrh//Rodinny PWA Planovac//CS',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeICSText(calendarTitle)}`,
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadICSFile(profile: FamilyProfile, items: ScheduleItem[], filename: string): void {
  const content = buildICSContent(profile, items);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
