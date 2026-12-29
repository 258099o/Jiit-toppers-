import type { Prisma } from '@prisma/client';

export declare function saveGrades(
  tx: Prisma.TransactionClient,
  owner: { userId: string; termId: string },
  grades: Omit<Prisma.GradeRecordCreateManyInput, 'id' | 'createdAt' | 'updatedAt' | 'userId' | 'termId'>[],
): Promise<void>;
