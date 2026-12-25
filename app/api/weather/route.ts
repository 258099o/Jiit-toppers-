import { NextResponse, type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { loadCampusWeather } from '@/lib/server/weather';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Current weather at the JIIT Noida campus; the fort's sky follows it. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('weather:get', request, 120, 60_000))) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
  }
  const weather = await loadCampusWeather();
  if (!weather) return NextResponse.json({ error: 'WEATHER_UNAVAILABLE' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(weather, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800' } });
}
