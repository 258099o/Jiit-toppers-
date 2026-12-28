import type { Prisma } from '@prisma/client';

export function updateResumeVersion(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    resumeId: string;
    data: Prisma.ResumeVersionUpdateInput;
    select: Prisma.ResumeVersionSelect;
  },
): Promise<{ id: string } | null>;
