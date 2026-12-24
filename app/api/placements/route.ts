import { NextResponse, type NextRequest } from 'next/server';
import { fetchOfficialPlacements, type PlacementsApiResponse } from '@/lib/placements-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 30 * 60 * 1000;
let cache: { expiresAt: number; payload: PlacementsApiResponse } | null = null;

export async function GET(request: NextRequest) {
  const now = Date.now();
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return NextResponse.json(cache.payload, { headers: { 'Cache-Control': 'no-store' } });
  }
  const payload = await fetchOfficialPlacements();
  if (payload.officialStatus === 'LIVE') cache = { expiresAt: now + CACHE_TTL_MS, payload };
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
}
