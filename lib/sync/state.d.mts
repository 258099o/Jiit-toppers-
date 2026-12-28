export type SyncMeta = {
  userId: string | null;
  known: Record<string, { raw: string | null; at: number }>;
  dirty: Record<string, { raw: string | null; at: number }>;
  lastSync: number;
};
export type SyncChange = { key: string; value: string | null; updatedAt: number };
type Read = (key: string) => string | null;
export declare const SYNC_BATCH_BYTES: number;
export declare function noteChanges(meta: SyncMeta, keys: string[], read: Read, now: number): boolean;
export declare function localTime(meta: SyncMeta, key: string, raw: string | null): number;
export declare function decide(meta: SyncMeta, key: string, raw: string | null, server: SyncChange): 'take' | 'agree' | 'keep';
export declare function planPush(meta: SyncMeta, keys: string[], read: Read, now: number, maxValue: number): { batches: SyncChange[][]; tooLarge: string[] };
export declare function markSaved(meta: SyncMeta, batch: SyncChange[]): void;
