import { NextResponse, type NextRequest } from 'next/server';
import { fetchOfficialPlacements, type PlacementsApiResponse } from '@/lib/placements-data';
import { recordRouteLatency } from '@/lib/observability/telemetry.mjs';
import { cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE_TTL_SECONDS = 30 * 60;
const CACHE_KEY = 'placements:official:v1';

export async function GET(request: NextRequest) {
  const start = performance.now();
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';

  const allowed = await allowAsync(forceRefresh ? 'placements:refresh' : 'placements:get', request, forceRefresh ? 5 : 60, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
  }

  if (!forceRefresh) {
    const cached = await cacheGetJson<PlacementsApiResponse>(CACHE_KEY);
    if (cached) {
      recordRouteLatency('/api/placements', performance.now() - start, 200);
      return NextResponse.json(cached, { headers: { 'Cache-Control': 'no-store' } });
    }
  }

  const payload = await fetchOfficialPlacements();
  if (payload.officialStatus === 'LIVE') {
    await cacheSetJson(CACHE_KEY, payload, CACHE_TTL_SECONDS);
  }
  recordRouteLatency('/api/placements', performance.now() - start, 200);
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
}
