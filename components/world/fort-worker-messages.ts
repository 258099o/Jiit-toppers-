import type { FortSettings, FortWorld } from './fort-world';

/** What the page sends the fort's worker. */
export type ToWorker =
  | { type: 'start'; canvas: OffscreenCanvas; settings: FortSettings }
  | { type: 'call'; name: FortCall; args: unknown[] }
  | { type: 'dispose' };

/** What the worker answers. failed: the fort cannot be drawn in a worker here. */
export type FromWorker = { type: 'ready' | 'tooSlow' | 'failed' };

export type FortCall = Exclude<keyof FortWorld, 'dispose'>;
/** The fort's controls without dispose: calls that may arrive before it is built. */
export type FortControls = Pick<FortWorld, FortCall>;
