export type StudySession = { subject: string; minutes: number; date: string };
export declare const STUDY_LOG_KEY: string;
export declare const MAX_SESSIONS: number;
export declare function logSession(log: StudySession[] | null, session: StudySession): StudySession[];
export declare function minutesBySubject(log: StudySession[] | null, today: string, days?: number): Array<{ subject: string; minutes: number }>;
export declare function streak(log: StudySession[] | null, today: string): number;
export declare function formatMinutes(minutes: number): string;
