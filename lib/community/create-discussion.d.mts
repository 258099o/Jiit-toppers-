import type { Prisma } from '@prisma/client';

export function createDiscussionWithinLimit(
  tx: Prisma.TransactionClient,
  input: {
    authorId: string;
    data: Prisma.DiscussionUncheckedCreateInput;
    max?: number;
    windowMinutes?: number;
    now?: Date;
  },
): Promise<{ id: string } | null>;
