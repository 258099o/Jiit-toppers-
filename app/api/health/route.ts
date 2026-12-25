import { NextResponse, type NextRequest } from 'next/server';
import { activeAuthProvider } from '@/lib/auth/identity';
import { getAllCircuitBreakerSnapshots } from '@/lib/http/circuit-breaker.mjs';
import { getLatencyStats, recordRouteLatency } from '@/lib/observability/telemetry.mjs';
import { getCacheHealth } from '@/lib/server/cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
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
        telemetry: { latency: getLatencyStats(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const { prisma } = await import('@/lib/prisma');
    await prisma.$queryRaw`SELECT 1`;
    const database = 'connected';
    const status = authConfigured && cacheHealth !== 'unavailable' ? 'ok' : 'degraded';
    const statusCode = status === 'ok' ? 200 : 503;
    recordRouteLatency('/api/health', performance.now() - start, statusCode);

    return NextResponse.json(
      {
        status,
        services: { database, auth: authConfigured ? 'configured_unverified' : 'not_configured', cache: cacheHealth },
        telemetry: { latency: getLatencyStats(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: statusCode, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    recordRouteLatency('/api/health', performance.now() - start, 503);
    return NextResponse.json(
      {
        status: 'degraded',
        services: { database: 'unavailable', auth: authConfigured ? 'configured_unverified' : 'not_configured', cache: cacheHealth },
        telemetry: { latency: getLatencyStats(), circuits: getAllCircuitBreakerSnapshots() },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
