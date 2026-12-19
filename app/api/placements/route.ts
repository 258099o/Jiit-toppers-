import { NextResponse, type NextRequest } from 'next/server';
import {
  fetchLivePlacements,
  normalizeSeason,
  type PlacementSeason,
  type PlacementsApiResponse,
} from '@/lib/placements-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 2 * 60 * 1000;
const PARTIAL_CACHE_TTL_MS = 45 * 1000;
const responseCache = new Map<PlacementSeason, { expiresAt: number; payload: PlacementsApiResponse }>();

export async function GET(request: NextRequest) {
  const season = normalizeSeason(request.nextUrl.searchParams.get('season'));
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
  const now = Date.now();

  if (!forceRefresh) {
    const cached = responseCache.get(season);
    if (cached && cached.expiresAt > now) {
      return NextResponse.json(cached.payload, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  }

  const payload = await fetchLivePlacements(season);
  if (payload.sourceStatus === 'LIVE' || payload.officialStatus === 'LIVE') {
    const ttl =
      payload.sourceStatus === 'LIVE' && payload.officialStatus === 'LIVE'
        ? CACHE_TTL_MS
        : PARTIAL_CACHE_TTL_MS;
    responseCache.set(season, { expiresAt: now + ttl, payload });
  }

  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
