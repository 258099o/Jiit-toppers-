import type { FestivalLook } from './festivals.mjs';
import type { CalendarEntry } from './jiit-calendar.mjs';

export type EventDate = { from: string; to: string };
export type EventLink = { label: string; url: string };
export type EventPage = {
  slug: string;
  name: string;
  kind: 'festival' | 'campus';
  /** The moving scene, or null for a quiet page. */
  look: FestivalLook | null;
  about: string;
  marks: string[];
  greeting: string | null;
  /** A caution about the date, such as the moon. */
  note?: string;
  /** Festival key for "try this look" on the whole site, or null. */
  previewKey: string | null;
  /** Same day every year (MM-DD), or null. */
  annual: EventDate | null;
  /** Checked dates, oldest first. */
  dates: EventDate[];
  links: EventLink[];
};
export declare const DOPT_2027: EventLink;
export declare const EVENTS: EventPage[];
export declare function eventBySlug(slug: string): EventPage | null;
export declare function eventForFestival(key: string): EventPage | null;
export declare function nextDate(event: EventPage, ymd: string): EventDate | null;
export declare function lastDate(event: EventPage, ymd: string): EventDate | null;
export declare function eventsByDate(ymd?: string): Array<{ event: EventPage; date: EventDate | null }>;
export declare function campusAround(date: EventDate, around?: number): CalendarEntry[];
/** The event to announce on `ymd`, or null on a day of mourning. */
export declare function upcomingEvent(ymd: string): { event: EventPage; date: EventDate } | null;
export declare function calendarWithFests(): CalendarEntry[];
export declare function eventIcs(event: EventPage, date: EventDate): string;
