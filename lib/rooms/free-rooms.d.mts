export type Campus = '62' | '128';
export type SharedSlot = { room: string; day: number; start: string; end: string; teacher?: string };
export type TeacherSlot = { day: number; start: number; end: number; room: string };
export type Teacher = { name: string; slots: TeacherSlot[] };
export type RoomBusy = { day: number; start: number; end: number; reports: number };
export type RoomUse = { room: string; busy: RoomBusy[] };
export type RoomNow =
  | { room: string; free: true; freeUntil: number }
  | { room: string; free: false; busyUntil: number; reports: number };

export declare const CAMPUSES: readonly Campus[];
export declare const MAX_SHARED_SLOTS: number;
export declare const DAY_START: number;
export declare const DAY_END: number;
export declare function toMinutes(value: unknown): number | null;
export declare function normaliseRoom(value: unknown): string | null;
export declare function roomsFromTimetable(slots: unknown): SharedSlot[];
export declare function buildRoomIndex(shares: unknown[][]): Map<string, Map<number, Array<{ start: number; end: number; reports: number }>>>;
export declare function serialiseIndex(index: ReturnType<typeof buildRoomIndex>): RoomUse[];
export declare function roomsAt(rooms: RoomUse[], day: number, minute: number): RoomNow[];
export declare function freeFor(rooms: RoomUse[], day: number, minute: number, minutes: number): Array<Extract<RoomNow, { free: true }>>;
export declare function blockOf(room: string): string;
export declare function teacherKey(value: unknown): string | null;
export declare function cleanTeacher(value: unknown): string | null;
export declare function buildTeachers(shares: unknown[][]): Teacher[];
export declare function teacherAt(teacher: Teacher, day: number, minute: number): { now: TeacherSlot | null; next: TeacherSlot | null; today: TeacherSlot[] };
export declare function searchTeachers(teachers: Teacher[], query: string): Teacher[];
export type FreePeriod = { start: number; end: number; before: string; after: string; near: string | null };
export declare function freePeriods(slots: Array<{ day: number; start: string; end: string; room?: string; subject?: string }>, day: number, minMinutes?: number): FreePeriod[];
export declare function roomsForPeriod(rooms: RoomUse[], day: number, period: FreePeriod, limit?: number): Array<Extract<RoomNow, { free: true }> & { sameBlock: boolean }>;
export declare function cleanCabin(value: unknown): string | null;
