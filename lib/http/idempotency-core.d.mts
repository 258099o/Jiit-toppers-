export type IdempotencyAnswer = { status: number; body: unknown; replay?: boolean };
export type IdempotencyStore = {
  claim(key: string, claim: { token: string; requestHash: string }, ttlSeconds: number): Promise<boolean>;
  read(key: string): Promise<{ requestHash: string; status: number | null; body: unknown } | null>;
  finish(key: string, token: string, answer: { requestHash: string; status: number; body: unknown }, ttlSeconds: number): Promise<boolean>;
  release(key: string, token: string): Promise<void>;
};
export declare const LOCK_TTL_SECONDS: number;
export declare const REPLAY_TTL_SECONDS: number;
export declare function runOnce(options: { store: IdempotencyStore; key: string; token: string; requestHash: string; run: () => Promise<{ status: number; body: unknown }> }): Promise<IdempotencyAnswer>;
