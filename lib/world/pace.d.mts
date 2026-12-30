export declare const DRAW_BUDGET_MS: number;
export declare const FRAME_GAP_MS: number;
export declare const PAUSE_MS: number;
export declare const SLOW_LIMIT: number;
export type Pace = { drew: (ms: number) => void; rest: () => void; tooSlow: (now: number) => boolean };
export declare function createPace(): Pace;
export declare const WATCH_MS: number;
export declare const WATCH_REST_MS: number;
export type PageWatch = { start: () => void; look: () => void; stop: () => void };
export declare function createPageWatch(io: {
  onSlow: () => void;
  frame: (cb: (now: number) => void) => number;
  cancelFrame: (id: number) => void;
  later: (cb: () => void, ms: number) => number;
  cancelLater: (id: number) => void;
}): PageWatch;
