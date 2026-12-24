import type { TimetableSlot } from './timetable.mjs';
export declare function encodeTimetable(slots: TimetableSlot[]): string;
export declare function decodeTimetable(packed: string, makeId: () => string): TimetableSlot[] | null;
