import type { Prisma } from '@prisma/client';

export function createWithinUserQuota<T>(
  tx: Prisma.TransactionClient,
  input: {
    lockKey: string;
    count: () => Promise<number>;
    limit: number;
    create: () => Promise<T>;
  },
): Promise<T | null>;
