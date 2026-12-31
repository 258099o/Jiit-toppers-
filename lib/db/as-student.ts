import 'server-only';

import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * Private records are reached as `jt_student`, a database role that sees only the
 * named student's rows (migration 20261229000300_student_rows). A query that forgets
 * its `userId` filter then returns that student's rows, never someone else's.
 * Both settings end with the transaction, so a pooled connection carries nothing over.
 */
const become = (db: Pick<Prisma.TransactionClient, '$executeRaw'>, userId: string) => {
  if (!userId) throw new Error('A student id is required');
  return db.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true), set_config('role', 'jt_student', true)`;
};

/** Several queries in one transaction, as this student. */
export function asStudent<T>(userId: string, work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { timeout?: number }): Promise<T> {
  return prisma.$transaction(async tx => {
    await become(tx, userId);
    return work(tx);
  }, options);
}

/** A client whose every query runs as this student, each in a transaction of its own. */
export function studentDb(userId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const [, result] = await prisma.$transaction([become(prisma, userId), query(args)]);
          return result;
        },
      },
    },
  });
}
