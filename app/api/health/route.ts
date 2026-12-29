import type { NextRequest } from 'next/server';
import { activeAuthProvider } from '@/lib/auth/identity';
import { getAllCircuitBreakerSnapshots } from '@/lib/http/circuit-breaker.mjs';
import { guard, jsonNoStore, withTimeout } from '@/lib/http/api';
import { readFigures } from '@/lib/observability/figures';
import { publicHealth } from '@/lib/observability/health.mjs';
import { readJobQueue } from '@/lib/observability/job-queue';
import { recordRouteLatency } from '@/lib/observability/telemetry.mjs';
import { getCacheHealth } from '@/lib/server/cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function checkDatabase(): Promise<{ database: string; schema?: string }> {
  if (!process.env.DATABASE_URL) return { database: 'not_configured' };
  try {
    const { prisma } = await import('@/lib/prisma');
    const rows = await withTimeout(prisma.$queryRaw<Array<{ ready: boolean }>>`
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
    `, 4000, 'health.database');
    return { database: 'connected', schema: rows[0]?.ready === true ? 'ready' : 'migration_required' };
  } catch {
    return { database: 'unavailable', schema: 'unknown' };
  }
}

async function check() {
  const [database, cache] = await Promise.all([checkDatabase(), getCacheHealth()]);
  return publicHealth({ ...database, auth: activeAuthProvider() ? 'configured_unverified' : 'not_configured', cache });
}

let latest: { until: number; answer: ReturnType<typeof check> } | null = null;

/** Anyone can call this address, so one check serves everyone who asks within five seconds. */
function sharedCheck() {
  if (!latest || latest.until <= Date.now()) latest = { until: Date.now() + 5000, answer: check() };
  return latest.answer;
}

/**
 * Public: whether the site and each service it needs are working, and nothing else.
 * `?details=1`: also speed, errors, circuits and background jobs, for a signed-in admin only.
 */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('details') === '1') {
    const auth = await guard(request, { role: 'ADMIN' });
    if (!auth.ok) return auth.response;
    const [health, figures, jobs] = await Promise.all([sharedCheck(), readFigures(), readJobQueue()]);
    return jsonNoStore({ ...health, details: { figures, jobs, circuits: getAllCircuitBreakerSnapshots() } });
  }
  const start = performance.now();
  const health = await sharedCheck();
  const status = health.status === 'ok' ? 200 : 503;
  recordRouteLatency('/api/health', performance.now() - start, status);
  return Response.json(health, { status, headers: { 'Cache-Control': 'no-store' } });
}
