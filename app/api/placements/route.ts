import { NextResponse, type NextRequest } from 'next/server';
import {
  fetchLivePlacements,
  normalizeSeason,
  type PlacementSeason,
  type PlacementsApiResponse,
} from '@/lib/placements-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 5 * 60 * 1000;
const responseCache = new Map<PlacementSeason, { expiresAt: number; payload: PlacementsApiResponse }>();

export async function GET(request: NextRequest) {
  const season = normalizeSeason(request.nextUrl.searchParams.get('season'));
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
  const now = Date.now();

  if (!forceRefresh) {
    const cached = responseCache.get(season);
    if (cached && cached.expiresAt > now) {
      return NextResponse.json(cached.payload, {
        headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' },
      });
    }
  }

  const payload = await fetchLivePlacements(season);
  if (payload.sourceStatus === 'LIVE') {
    responseCache.set(season, { expiresAt: now + CACHE_TTL_MS, payload });
  }

  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' },
  });
}
