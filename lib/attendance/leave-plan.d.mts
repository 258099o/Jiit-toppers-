import type { SkipSubject } from './skip-day.mjs';
export declare const MAX_LEAVE_DAYS: number;
export declare function closedDates(entries: Array<{ start: string; end?: string }>): Set<string>;
export declare function classesToRecover(attended: number, held: number, target: number): number | null;
export type LeaveSubject = SkipSubject & { recover: number | null };
export declare function leavePlan(
  timetable: Array<{ day: number; code: string; subject: string }>,
  rows: Array<{ key: string; name: string; held: number; attended: number }>,
  fromYmd: string,
  toYmd: string,
  options?: { target?: number; closed?: Set<string> },
):
  | { ok: false; reason: 'INVALID_DATE' | 'END_BEFORE_START' | 'TOO_LONG' }
  | { ok: true; verdict: 'no-classes' | 'risky' | 'partly-known' | 'safe'; subjects: LeaveSubject[]; classes: number; teachingDays: number; closedDays: string[] };
export type LeaveSuggestion = { from: string; to: string; days: number; classes: number; restDays: number; verdict: 'safe' | 'partly-known' };
export declare function suggestLeaves(
  timetable: Array<{ day: number; code: string; subject: string }>,
  rows: Array<{ key: string; name: string; held: number; attended: number }>,
  fromYmd: string,
  options?: { target?: number; closed?: Set<string>; horizon?: number; limit?: number },
): LeaveSuggestion[];
