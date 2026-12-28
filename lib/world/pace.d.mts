export declare const DRAW_BUDGET_MS: number;
export declare const FRAME_GAP_MS: number;
export declare const PAUSE_MS: number;
export declare const SLOW_LIMIT: number;
export type Pace = { drew: (ms: number) => void; rest: () => void; tooSlow: (now: number) => boolean };
export declare function createPace(): Pace;
