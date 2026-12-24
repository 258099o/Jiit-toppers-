export type SkipSubject = { subject: string; code: string; classes: number; matched: boolean; now?: number; after?: number; safe?: boolean };
export declare function matchSubject<R extends { key: string; name: string; held: number; attended: number }>(slot: { code: string; subject: string }, rows: R[]): R | null;
export declare function skipDay(slots: Array<{ code: string; subject: string }>, rows: Array<{ key: string; name: string; held: number; attended: number }>, target?: number): { verdict: 'no-classes' | 'risky' | 'partly-known' | 'safe'; subjects: SkipSubject[] };
