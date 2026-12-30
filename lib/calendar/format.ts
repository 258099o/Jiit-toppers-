import type { CalendarEntry, EventKind } from './jiit-calendar.mjs';

const fmt = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });

/** "14 Jul", "24–31 Jul" or "15 Dec – 3 Jan". */
export function dateRange(entry: Pick<CalendarEntry, 'start' | 'end'>) {
  const { start, end } = entry;
  if (!end || end === start) return fmt(start, { day: 'numeric', month: 'short' });
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${fmt(start, { day: 'numeric' })}–${fmt(end, { day: 'numeric', month: 'short' })}`;
  }
  return `${fmt(start, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short' })}`;
}

export const monthLabel = (ym: string) => fmt(`${ym}-01`, { month: 'long', year: 'numeric' });
export const monthShortLabel = (ym: string) => fmt(`${ym}-01`, { month: 'short', year: 'numeric' });
export const fullDate = (ymd: string) => fmt(ymd, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const weekday = (ymd: string) => fmt(ymd, { weekday: 'short' });

export const KIND: Record<EventKind, { label: string; badge: string }> = {
  exam: { label: 'Exam', badge: 'badge-danger' },
  break: { label: 'Break', badge: 'badge-success' },
  holiday: { label: 'Holiday', badge: 'badge-warm' },
  deadline: { label: 'Deadline', badge: 'badge-warning' },
  results: { label: 'Results', badge: 'badge-info' },
  classes: { label: 'Classes', badge: 'badge-accent' },
  event: { label: 'Event', badge: '' },
  festival: { label: 'Festival', badge: '' },
};

export const TERM_LABEL: Record<CalendarEntry['term'], string> = {
  ODD: 'Odd Sem',
  EVEN: 'Even Sem',
  SUMMER: 'Summer',
};

/** Add `deltaDays` to a `YYYY-MM-DD` string in UTC calendar space. */
export function shiftYmd(ymd: string, deltaDays: number): string {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

/** Generate a 7-column Sun–Sat matrix of cells for `YYYY-MM`. */
export function buildMonthCells(ym: string): Array<{ ymd: string; day: number; inMonth: boolean; dow: number }> {
  const [yearStr, monthStr] = ym.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const firstDow = new Date(Date.UTC(year, monthIdx, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;
  const startDate = new Date(Date.UTC(year, monthIdx, 1 - firstDow));

  return Array.from({ length: totalCells }, (_, i) => {
    const d = new Date(startDate.getTime() + i * 86400000);
    const ymd = d.toISOString().slice(0, 10);
    return {
      ymd,
      day: d.getUTCDate(),
      inMonth: ymd.slice(0, 7) === ym,
      dow: d.getUTCDay(),
    };
  });
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/** Serialize academic calendar entries into an all-day RFC 5545 `.ics` file. */
export function buildCalendarIcs(entries: readonly CalendarEntry[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JIIT Toppers//Academic Calendar 2026-27//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:JIIT Noida Academic Calendar 2026-27',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  entries.forEach((entry, index) => {
    const startCompact = entry.start.replace(/-/g, '');
    const exclusiveEnd = shiftYmd(entry.end ?? entry.start, 1).replace(/-/g, '');
    const uid = `jiit-${startCompact}-${entry.kind}-${index}@jiit-toppers.app`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:20261222T000000Z`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${exclusiveEnd}`,
      `SUMMARY:${escapeIcsText(entry.title)}`,
      `CATEGORIES:${escapeIcsText(`${KIND[entry.kind].label},${TERM_LABEL[entry.term]}`)}`,
      `DESCRIPTION:${escapeIcsText(entry.kind === 'festival' ? 'Festival or national day, not a JIIT holiday' : `JIIT Noida Academic Calendar (${TERM_LABEL[entry.term]}) — ${KIND[entry.kind].label}`)}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
