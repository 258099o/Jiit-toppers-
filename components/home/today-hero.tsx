'use client';

import { useComingClasses, useNow } from '@/components/timetable/use-timetable';
import { nowAndNext } from '@/lib/timetable/timetable.mjs';
import { entriesOn, upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { clock12, dayTimeline, istClock } from '@/lib/home/agenda.mjs';

const inText = (min: number) => (min < 60 ? `${min} min` : min < 120 ? `1 hr${min % 60 ? ` ${min % 60} min` : ''}` : `${Math.round(min / 60)} hrs`);
const where = (room: string) => (room ? ` in ${room}` : '');
const short = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * What Topper says on the home page: one line about right now, worked out
 * from the timetable and the JIIT calendar. Null until the clock is known.
 */
export function useTodayLine(): { headline: string; sub: string | null } | null {
  const now = useNow();
  const slots = useComingClasses(now);
  if (!now) return null;
  const { ymd, iso, minute } = istClock(now.getTime());
  const off = entriesOn(ymd).find(e => e.kind === 'holiday' || e.kind === 'break');
  const soon = upcomingEntries(ymd, 4).find(e => e.start > ymd && (e.kind === 'holiday' || e.kind === 'exam' || e.kind === 'deadline'));
  const soonLine = soon ? `${soon.title} ${soon.start === istClock(now.getTime() + 86_400_000).ymd ? 'tomorrow' : `on ${short(soon.start)}`}.` : null;
  const ahead = slots.length ? nowAndNext(slots, now).next : null;
  const later = ahead && ahead.dayOffset > 0 ? `${ahead.dayOffset === 1 ? 'Tomorrow' : 'Next class'}: ${ahead.slot.subject} at ${clock12(toMin(ahead.slot.start))}${where(ahead.slot.room)}.` : null;

  if (off) return { headline: `No classes today: ${off.title}${off.end && off.end > ymd ? ` till ${short(off.end)}` : ''}.`, sub: soonLine };
  if (iso === 7) return { headline: 'Sunday. No classes today.', sub: later ?? soonLine };
  if (!slots.length) return { headline: soonLine ? `Coming up: ${soonLine}` : 'Ask me anything about JIIT.', sub: 'Add your timetable and I’ll tell you your next class.' };
  const line = dayTimeline(slots, iso, minute);
  if (line.current) return { headline: `Now: ${line.current.subject}${where(line.current.room)}, till ${clock12(line.current.end)}.`, sub: line.next ? `Then ${line.next.subject} at ${clock12(line.next.start)}.` : 'Last class today.' };
  if (line.next) return { headline: `Next: ${line.next.subject}${where(line.next.room)}, in ${inText(line.next.start - minute)}.`, sub: line.remaining > 1 ? `${line.remaining} classes left today.` : 'Your only class left today.' };
  if (line.blocks.length) return { headline: 'Classes are done for today.', sub: later ?? soonLine };
  return { headline: 'No classes today.', sub: later ?? soonLine };
}
