import type { Campus, RoomShareEntry, RoomUse, Teacher } from '../rooms/free-rooms.mjs';
import type { SharedSlot } from './batch.mjs';

export type Even2027Meta = {
  readonly title: string;
  readonly campus: Campus;
  readonly semester: 2;
  readonly batchCount: number;
  readonly slotCount: number;
  readonly roomCount: number;
  readonly facultyLegendCount: number;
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
  group: string;
  groupLabel: string;
  slotCount: number;
  subjects: string[];
};

export declare const EVEN_2027_META: Even2027Meta;
export declare const EVEN_2027_128_META: Even2027Meta;
export declare const EVEN_2027_BATCHES: readonly string[];
export declare const EVEN_2027_128_BATCHES: readonly string[];
export declare const EVEN_2027_ALL_BATCHES: readonly string[];
export declare const EVEN_2027_BATCH_GROUPS: readonly Even2027BatchGroup[];
export declare const EVEN_2027_128_BATCH_GROUPS: readonly Even2027BatchGroup[];

export declare function officialBatchGroups(campus?: Campus | string): readonly Even2027BatchGroup[];
export declare function officialBatches(campus?: Campus | string): readonly string[];
export declare function campusOfBatch(batchInput: string | null | undefined): Campus | null;
export declare function officialBatchTimetable(batchInput: string | null | undefined, campus?: Campus | string): SharedSlot[] | null;
export declare function officialBatchSummary(batchInput: string | null | undefined, campus?: Campus | string): Even2027BatchSummary | null;
export declare function officialRoomShares(campus: Campus | string): RoomShareEntry[][];
export declare function officialCampusRooms(campus: Campus | string): {
  rooms: RoomUse[];
  teachers: Teacher[];
  contributors: number;
};

export type Even2027SearchHit = SharedSlot & { batches: string[] };
export declare function searchEven2027Batches(query: string, limit?: number, campus?: Campus | string): Even2027SearchHit[];
