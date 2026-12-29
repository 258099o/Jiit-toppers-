import type { ExamMarkRow, ExamSlot, SemesterGrade, SubjectAttendance } from './protocol.mjs';

export type ImportKind = 'attendance' | 'marks' | 'exams' | 'results';
type Read<K extends ImportKind, Row> = {
  ok: true; kind: K; rows: Row[]; skipped: number; alsoFound: ImportKind[]; semesterCode: string; enrollmentNo: string;
};
export type PortalImport = Read<'attendance', SubjectAttendance> | Read<'marks', ExamMarkRow> | Read<'exams', ExamSlot> | Read<'results', SemesterGrade>;
export type ImportRefusal = { ok: false; reason: 'empty' | 'too-long' | 'sign-in' | 'no-table' | 'no-rows' | 'unclear'; message: string; next: string };

export declare const MAX_TEXT: number;
export declare const KIND_LABELS: Record<ImportKind, string>;
export declare function headerOf(cells: string[]): { kind: ImportKind; columns: (string | null)[] } | null;
export declare function readDate(value: unknown): string | null;
export declare function parsePortalText(input: unknown): PortalImport | ImportRefusal;
export declare function checkRows(kind: ImportKind, rows: unknown[]): Record<number, string>;
