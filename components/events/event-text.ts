import type { EventDate } from '@/lib/calendar/events.mjs';
import { dateRange, fullDate } from '@/lib/calendar/format';
import { daysBetween } from '@/lib/calendar/jiit-calendar.mjs';

/** "Thu, 14 Jan 2027" or "27–28 Feb 2027". */
export const eventDate = (date: EventDate) =>
  date.from === date.to ? fullDate(date.from) : `${dateRange({ start: date.from, end: date.to })} ${date.to.slice(0, 4)}`;

/** "Today", "Tomorrow" or "In 16 days". */
export function countdown(date: EventDate, today: string) {
  const days = daysBetween(today, date.from);
  if (days <= 0) return date.from === date.to ? 'Today' : 'On now';
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}
