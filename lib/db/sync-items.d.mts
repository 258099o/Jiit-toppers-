import type { Prisma } from '@prisma/client';

export declare const REMOVED: string;
export declare function saveSyncItems(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  userId: string,
  items: { key: string; value: string | null; updatedAt: number }[],
): Promise<void>;
