type Session = { subject: string; minutes: number; date: string };
export type Rank = { name: string; hours: number };
export type Quest = { id: string; title: string; value: number; goal: number; unit: string; done: boolean };
export declare const RANKS: Rank[];
export declare function rankFor(log: readonly Session[] | null | undefined): { hours: number; current: Rank; next: Rank | null; progress: number; hoursToNext: number };
export declare function weekStart(today: string): string;
export declare function weeklyQuests(log: readonly Session[] | null | undefined, today: string): Quest[];
