export type SlotKind = 'lecture' | 'tutorial' | 'lab';
export type TimetableSlot = {
  id: string;
  /** ISO weekday: 1 = Monday ... 7 = Sunday. */
  day: number;
  /** 24-hour "HH:MM". */
  start: string;
  end: string;
  subject: string;
  code: string;
  kind: SlotKind;
  room: string;
  teacher: string;
};
export type SlotInput = Partial<Omit<TimetableSlot, 'day' | 'kind'>> & { day?: number | string; kind?: string };
export type SlotProblem = 'INVALID' | 'INVALID_DAY' | 'INVALID_TIME' | 'END_BEFORE_START' | 'NO_SUBJECT';

export declare const DAYS: readonly string[];
export declare const KINDS: readonly SlotKind[];
export declare const MAX_SLOTS: number;

export declare function minutesOf(value: string): number | null;
export declare function isoDay(date: Date): number;
export declare function parseDay(value: unknown): number | null;
export declare function normaliseSlot(input: SlotInput): { ok: true; slot: TimetableSlot } | { ok: false; reason: SlotProblem };
export declare function sortSlots(slots: TimetableSlot[]): TimetableSlot[];
export declare function slotsForDay(slots: TimetableSlot[], day: number): TimetableSlot[];
export declare function nowAndNext(
  slots: TimetableSlot[],
  now?: Date,
): { current: TimetableSlot | null; next: { slot: TimetableSlot; inMinutes: number; dayOffset: number } | null };
export declare function detectClashes(slots: TimetableSlot[]): Array<[string, string]>;
export declare function parseTimetableCsv(input: string): {
  slots: TimetableSlot[];
  errors: { line: number; reason: SlotProblem | 'EMPTY' | 'MISSING_COLUMNS' | 'TOO_MANY' }[];
};
export declare function toCsv(slots: TimetableSlot[]): string;
export declare function toIcs(
  slots: TimetableSlot[],
  options: { startDate: string; weeks?: number; stamp?: Date },
): { ok: true; ics: string } | { ok: false; reason: 'INVALID_DATE' };
