export type Standing = { status: 'below' | 'limit' | 'safe'; pct: number; canMiss: number; mustAttend: number | null; label: string; advice: string };
export declare function shownPercent(pct: number): string;
export declare function standing(counts: { held: number; attended: number }, target?: number): Standing | null;
export declare function attendanceOverview<T extends { held: number; attended: number; target?: number }>(subjects: T[], target?: number): {
  rows: Array<T & { standing: Standing }>; held: number; attended: number; pct: number | null; below: number; limit: number; summary: string;
};
