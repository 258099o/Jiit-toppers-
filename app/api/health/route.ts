import { NextResponse } from 'next/server';
import { activeAuthProvider } from '@/lib/auth/identity';
import { getAllCircuitBreakerSnapshots } from '@/lib/http/circuit-breaker.mjs';
import { getLatencyStats, recordRouteLatency } from '@/lib/observability/telemetry.mjs';
import { getCacheHealth } from '@/lib/server/cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Totals only: this address is public, and admins see each route on the Site health tab. */
function totals() {
  const { totalCount, totalErrors, p50Ms, p95Ms, p99Ms } = getLatencyStats();
  return { totalCount, totalErrors, p50Ms, p95Ms, p99Ms };
}

export async function GET() {
  const start = performance.now();
  const authConfigured = Boolean(activeAuthProvider());
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const cacheHealth = await getCacheHealth();

  if (!databaseConfigured) {
    recordRouteLatency('/api/health', performance.now() - start, 503);
    return NextResponse.json(
      {
        status: 'degraded',
        services: {
          database: 'not_configured',
          auth: authConfigured ? 'configured_unverified' : 'not_configured',
          cache: cacheHealth,
        },
        telemetry: { latency: totals(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const { prisma } = await import('@/lib/prisma');
    await prisma.$queryRaw`SELECT 1`;
    const schemaRows = await prisma.$queryRaw<Array<{ ready: boolean }>>`
      SELECT
        (
          SELECT COUNT(*) = 2
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'ResourceSubmission'
            AND column_name IN ('idempotencyKey', 'requestHash')
        )
        AND EXISTS (
          SELECT 1
          FROM pg_indexes
          WHERE schemaname = current_schema()
            AND tablename = 'ResourceSubmission'
            AND indexname = 'ResourceSubmission_uploaderId_idempotencyKey_key'
        )
        -- Every signed-in page reads this column.
        AND EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = 'User' AND column_name = 'batch'
        )
        AND EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = 'Announcement' AND column_name = 'subjectLabel'
        )
        -- Newer features each depend on a table of their own.
        AND NOT EXISTS (
          SELECT 1
          FROM unnest(ARRAY['IdempotencyRecord', 'DriveAccount', 'DriveFile', 'VaultVote', 'VaultSubjectOpen', 'BatchTimetable']) AS needed(name)
          WHERE NOT EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = current_schema() AND table_name = needed.name
          )
        )
        -- Private records are read as this role; without its rules every signed-in page fails.
        AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jt_student' AND pg_has_role(current_user, oid, 'MEMBER'))
        AND (SELECT COUNT(*) >= 13 FROM pg_policies WHERE schemaname = current_schema() AND policyname = 'own_rows') AS ready
    `;
    const schemaReady = schemaRows[0]?.ready === true;
    const database = 'connected';
    const status = authConfigured && cacheHealth !== 'unavailable' && schemaReady ? 'ok' : 'degraded';
    const statusCode = status === 'ok' ? 200 : 503;
    recordRouteLatency('/api/health', performance.now() - start, statusCode);

    return NextResponse.json(
      {
        status,
        services: { database, schema: schemaReady ? 'ready' : 'migration_required', auth: authConfigured ? 'configured_unverified' : 'not_configured', cache: cacheHealth },
        telemetry: { latency: totals(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: statusCode, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    recordRouteLatency('/api/health', performance.now() - start, 503);
    return NextResponse.json(
      {
        status: 'degraded',
        services: { database: 'unavailable', schema: 'unknown', auth: authConfigured ? 'configured_unverified' : 'not_configured', cache: cacheHealth },
        telemetry: { latency: totals(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
