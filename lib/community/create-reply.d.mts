export function createReplyWithinLimit(
  tx: import('@prisma/client').Prisma.TransactionClient,
  input: {
    discussionId: string;
    authorId: string;
    body: string;
    parentId?: string;
    max?: number;
    windowMinutes?: number;
    now?: Date;
  },
): Promise<{ id: string } | null>;
