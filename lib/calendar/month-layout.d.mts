import type { CalendarEntry } from './jiit-calendar.mjs';

export type WeekBar = { entry: CalendarEntry; from: number; to: number; lane: number; starts: boolean; ends: boolean };
/** One week's entries as bars in lanes, with how many did not fit on each day. */
export declare function layoutWeek(days: readonly string[], entries: readonly CalendarEntry[], maxLanes?: number): { bars: WeekBar[]; more: number[]; lanes: number };
