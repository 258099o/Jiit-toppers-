import type { Campus, RoomShareEntry, RoomUse, Teacher } from '../rooms/free-rooms.mjs';
import type { SharedSlot } from './batch.mjs';

export type Even2027Semester = 2 | 4 | 6 | 8;

export type Even2027Meta = {
  readonly title: string;
  readonly campus: Campus;
  readonly semester: Even2027Semester;
  readonly batchCount: number;
  readonly slotCount: number;
  readonly roomCount: number;
  readonly facultyLegendCount: number;
  readonly note?: string;
};

export type Even2027BatchGroup = {
  readonly group: string;
  readonly campus: Campus;
  readonly label: string;
  readonly description: string;
  readonly batches: readonly string[];
};

export type Even2027BatchSummary = {
  batch: string;
  campus: string;
  semester: Even2027Semester;
  group: string;
  groupLabel: string;
  slotCount: number;
  subjects: string[];
};

export declare const EVEN_2027_SEMESTERS: readonly Even2027Semester[];
export declare const EVEN_2027_META: Even2027Meta;
export declare const EVEN_2027_128_META: Even2027Meta;
export declare const EVEN_2027_BATCHES: readonly string[];
export declare const EVEN_2027_128_BATCHES: readonly string[];
export declare const EVEN_2027_ALL_BATCHES: readonly string[];
export declare const EVEN_2027_BATCH_GROUPS: readonly Even2027BatchGroup[];
export declare const EVEN_2027_128_BATCH_GROUPS: readonly Even2027BatchGroup[];

export declare function officialBatchGroups(campus?: Campus | string, semester?: number): readonly Even2027BatchGroup[];
export declare function officialBatches(campus?: Campus | string, semester?: number): readonly string[];
export declare function officialSemesterMeta(campus?: Campus | string, semester?: number): Even2027Meta | null;
export declare function campusOfBatch(batchInput: string | null | undefined, semester?: number): Campus | null;
export declare function officialBatchTimetable(batchInput: string | null | undefined, campus?: Campus | string, semester?: number): SharedSlot[] | null;
export declare function officialBatchSummary(batchInput: string | null | undefined, campus?: Campus | string, semester?: number): Even2027BatchSummary | null;
export declare function officialRoomShares(campus: Campus | string): RoomShareEntry[][];
export declare function officialCampusRooms(campus: Campus | string): {
  rooms: RoomUse[];
  teachers: Teacher[];
  contributors: number;
};

export type Even2027SearchHit = SharedSlot & { batches: string[] };
export declare function searchEven2027Batches(query: string, limit?: number, campus?: Campus | string, semester?: number): Even2027SearchHit[];
