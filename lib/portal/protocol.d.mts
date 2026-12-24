export declare const PORTAL_API: string;
export type PortalSession = {
  token: string; expiresAt: string | null; instituteId: string; instituteLabel: string;
  memberId: string; clientId: string; memberType: string; name: string; enrollmentNo: string;
  username?: string; tokenDate?: string;
};
export type PortalSemester = { id: string; code: string };
export type AttendanceComponent = { key: string; label: string; held: number | null; attended: number | null; percentage: number | null };
export type SubjectAttendance = { subjectId: string; code: string; name: string; held: number | null; attended: number | null; percentage: number | null; components: AttendanceComponent[] };
export type ExamEvent = { id: string; code: string; name: string; registrationId: string; from: string };
export type ExamSlot = { name: string; code: string; date: string | null; start: string | null; end: string | null; room: string | null; seat: string | null; rawWhen: string };
export type SemesterGrade = { semester: number; sgpa: number | null; cgpa: number | null; credits: number | null; earnedCredits: number | null };

export declare function istParts(date?: Date): { day: number; month: number; year: number; weekday: number };
export declare function dateSequence(date?: Date): string;
export declare function encryptBytes(bytes: Uint8Array, date?: Date): Promise<Uint8Array>;
export declare function decryptBytes(bytes: Uint8Array, date?: Date): Promise<Uint8Array>;
export declare function sealPayload(value: unknown, date?: Date): Promise<string>;
export declare function openPayload(text: string, date?: Date): Promise<unknown>;
export declare function localName(date?: Date): Promise<string>;
export declare function tokenExpiry(token: string): Date | null;
export declare function splitSubject(raw: unknown): { name: string; code: string };
export declare function normalizeSession(regdata: unknown): PortalSession | null;
export declare function normalizeAttendanceMeta(response: unknown): { styNumber: string; semesters: PortalSemester[] };
export declare function normalizeAttendance(response: unknown): SubjectAttendance[];
export declare function subjectComponentIds(row: unknown): string[];
export declare function countClasses(response: unknown): { held: number; attended: number } | null;
export declare function normalizeExamSemesters(response: unknown): PortalSemester[];
export declare function normalizeExamEvents(response: unknown): ExamEvent[];
export declare function parsePortalDate(value: unknown): string | null;
export declare function normalizeExamSchedule(response: unknown): ExamSlot[];
export declare function normalizeSgpa(response: unknown): SemesterGrade[];
export declare function portalErrorMessage(body: unknown): string | null;

export type Registration = { id: string; code: string };
export type GradeCardRow = { code: string; name: string; grade: string | null; gradePoint: number | null; credits: number | null };
export type SubjectFaculty = { code: string; name: string; credits: number | null; teachers: { name: string; component: string }[] };
export type FeeRow = { semester: string; academicYear: string; head: string; amount: number | null; received: number | null; due: number | null };
export type FeeSummary = { rows: FeeRow[]; totals: { amount: number; received: number; due: number } };
export type HostelDetail = { hostel: string; type: string | null; floor: string | null; room: string | null; bed: string | null; allottedOn: string | null; from: string | null; until: string | null };
export declare function normalizeRegistrations(response: unknown): Registration[];
export declare function normalizeGradeCard(response: unknown): { subjects: GradeCardRow[] };
export declare function normalizeFaculties(response: unknown): { totalCredits: number | null; subjects: SubjectFaculty[] };
export declare function normalizeFeeSummary(response: unknown): FeeSummary;
export declare function normalizeHostel(response: unknown): HostelDetail | null;

export type ExamMarkRow = { code: string; subject: string; exam: string; obtained: number | null; full: number | null };
export declare function normalizeMarksSemesters(response: unknown): PortalSemester[];
export declare function normalizeExamMarks(response: unknown): { rows: ExamMarkRow[] };
