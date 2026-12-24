export type LongWeekend = { start: string; end: string; days: number; holidays: string[]; bridge: string | null };
export declare function longWeekends(holidays: Array<{ start: string; end?: string; title: string }>, fromYmd: string, options?: { saturdayOff?: boolean; untilYmd?: string; breaks?: Array<{ start: string; end?: string }> }): LongWeekend[];
