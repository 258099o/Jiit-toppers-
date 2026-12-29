export type EventKind = 'classes' | 'exam' | 'break' | 'holiday' | 'deadline' | 'event' | 'results' | 'festival';
export type CalendarEntry = { start: string; end?: string; title: string; kind: EventKind; term: 'ODD' | 'EVEN' | 'SUMMER'; href?: string };
export declare const JIIT_CALENDAR_SOURCE: { label: string; url: string; page: string; checked: string };
export declare const ACADEMIC_EVENTS: CalendarEntry[];
export declare const JIIT_HOLIDAYS: Array<{ start: string; end?: string; title: string }>;
export declare function calendarEntries(): CalendarEntry[];
export declare function upcomingEntries(ymd: string, limit?: number): CalendarEntry[];
export declare function entriesOn(ymd: string): CalendarEntry[];
export declare function daysBetween(fromYmd: string, toYmd: string): number;
