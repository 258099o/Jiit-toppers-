export declare const CYCLE_MINUTES: number;
export declare const FALL_ASLEEP_MINUTES: number;
export declare function clock(minutes: number): string;
export declare function firstClassStart(slots: ReadonlyArray<{ day: number; start: string }>, day: number): number | null;
export declare function bedtimesFor(classStart: number, options?: { readyMinutes?: number; cycles?: number[] }): { wake: string; options: { cycles: number; hours: number; bedtime: string }[] };
export declare function wakeTimesFrom(nowMinutes: number, cycles?: number[]): { cycles: number; hours: number; wake: string }[];
