import type { CalendarEntry, EventKind } from './jiit-calendar.mjs';

const fmt = (ymd: string, opts: Intl.DateTimeFormatOptions) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });

/** "14 Jul", "24–31 Jul" or "15 Dec – 3 Jan". */
export function dateRange(entry: Pick<CalendarEntry, 'start' | 'end'>) {
  const { start, end } = entry;
  if (!end || end === start) return fmt(start, { day: 'numeric', month: 'short' });
  if (start.slice(0, 7) === end.slice(0, 7)) return `${fmt(start, { day: 'numeric' })}–${fmt(end, { day: 'numeric', month: 'short' })}`;
  return `${fmt(start, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short' })}`;
}

export const monthLabel = (ym: string) => fmt(`${ym}-01`, { month: 'long', year: 'numeric' });
export const weekday = (ymd: string) => fmt(ymd, { weekday: 'short' });

export const KIND: Record<EventKind, { label: string; badge: string }> = {
  exam: { label: 'Exam', badge: 'badge-danger' },
  break: { label: 'Break', badge: 'badge-success' },
  holiday: { label: 'Holiday', badge: 'badge-warm' },
  deadline: { label: 'Deadline', badge: 'badge-warning' },
  results: { label: 'Results', badge: 'badge-info' },
  classes: { label: 'Classes', badge: 'badge-accent' },
  event: { label: 'Event', badge: '' },
};
