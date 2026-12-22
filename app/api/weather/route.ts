import { NextResponse } from 'next/server';
import { loadCampusWeather } from '@/lib/server/weather';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Current weather at the JIIT Noida campus; the fort's sky follows it. */
export async function GET() {
  const weather = await loadCampusWeather();
  if (!weather) return NextResponse.json({ error: 'WEATHER_UNAVAILABLE' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(weather, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800' } });
}
