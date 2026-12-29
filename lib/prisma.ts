import 'server-only';

import { PrismaClient } from '@prisma/client';
import { pooledDatabaseUrl } from '@/lib/db/pool-url.mjs';
import { logStructured, recordQuery } from '@/lib/observability/telemetry.mjs';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const runtimeUrl = pooledDatabaseUrl(process.env.DATABASE_URL);

function createClient(): PrismaClient {
  const client = new PrismaClient({
    ...(runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : {}),
    log: [{ emit: 'event', level: 'query' }, { emit: 'stdout', level: 'error' }, ...(process.env.NODE_ENV === 'development' ? [{ emit: 'stdout', level: 'warn' } as const] : [])],
  });
  // Times every query. A slow one is logged as its statement with placeholders, never with the values.
  client.$on('query', event => {
    if (recordQuery(event.duration)) logStructured({ level: 'warn', event: 'db.slow_query', durationMs: event.duration, meta: { statement: event.query.slice(0, 300) } });
  });
  return client;
}

export const prisma = globalForPrisma.prisma ?? createClient();

// Reuse the Prisma connection pool across hot module reloads AND warm serverless invocations.
globalForPrisma.prisma = prisma;

/** True when a database connection string is configured for this deployment. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
