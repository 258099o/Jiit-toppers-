import 'server-only';

import { PrismaClient } from '@prisma/client';
import { pooledDatabaseUrl } from '@/lib/db/pool-url.mjs';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const runtimeUrl = pooledDatabaseUrl(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

// Reuse the Prisma connection pool across hot module reloads AND warm serverless invocations.
globalForPrisma.prisma = prisma;

/** True when a database connection string is configured for this deployment. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
