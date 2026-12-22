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

export const DAYS: readonly string[];
export const KINDS: readonly SlotKind[];
export const MAX_SLOTS: number;

export function minutesOf(value: string): number | null;
export function isoDay(date: Date): number;
export function parseDay(value: unknown): number | null;
export function normaliseSlot(input: SlotInput): { ok: true; slot: TimetableSlot } | { ok: false; reason: SlotProblem };
export function sortSlots(slots: TimetableSlot[]): TimetableSlot[];
export function slotsForDay(slots: TimetableSlot[], day: number): TimetableSlot[];
export function nowAndNext(
  slots: TimetableSlot[],
  now?: Date,
): { current: TimetableSlot | null; next: { slot: TimetableSlot; inMinutes: number; dayOffset: number } | null };
export function detectClashes(slots: TimetableSlot[]): Array<[string, string]>;
export function parseTimetableCsv(input: string): {
  slots: TimetableSlot[];
  errors: { line: number; reason: SlotProblem | 'EMPTY' | 'MISSING_COLUMNS' | 'TOO_MANY' }[];
};
export function toCsv(slots: TimetableSlot[]): string;
export function toIcs(
  slots: TimetableSlot[],
  options: { startDate: string; weeks?: number; stamp?: Date },
): { ok: true; ics: string } | { ok: false; reason: 'INVALID_DATE' };
