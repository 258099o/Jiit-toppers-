import type { TimetableSlot } from './timetable.mjs';

export type SharedSlot = Omit<TimetableSlot, 'id'>;
export type BatchPick = { slots: SharedSlot[]; students: number; updatedAt: string };
export function cleanBatch(value: unknown): string | null;
export function sharedSlots(slots: unknown): SharedSlot[];
export function termStart(now?: Date): Date;
export function pickBatchTimetable(rows: { slots: unknown; updatedAt: Date | string }[]): BatchPick | null;
