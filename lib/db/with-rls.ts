import 'server-only';

import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * Runs a Prisma transaction scoped to `app.current_user_id` so PostgreSQL
 * Row-Level Security (RLS) policies in `prisma/rls.sql` enforce tenant isolation
 * at the database layer as well as in application code.
 */
export async function withRlsUser<T>(
  userId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (!userId || typeof userId !== 'string') {
    throw new Error('withRlsUser requires a valid userId');
  }
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
    return fn(tx);
  });
}
