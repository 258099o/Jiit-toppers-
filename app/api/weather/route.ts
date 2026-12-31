import { NextResponse, type NextRequest } from 'next/server';
import { limitAddress } from '@/lib/server/ip-throttle';
import { loadCampusWeather } from '@/lib/server/weather';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Current weather at the JIIT Noida campus; the fort's sky follows it. */
export async function GET(request: NextRequest) {
  const limited = await limitAddress('weather:get', request, 600, 60_000);
  if (limited) return limited;
  const weather = await loadCampusWeather();
  if (!weather) {
    return NextResponse.json(
      { available: false, error: 'WEATHER_UNAVAILABLE' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return NextResponse.json({ available: true, ...weather }, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800' } });
}
