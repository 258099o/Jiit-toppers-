import { type NextRequest } from 'next/server';
import { databaseUnavailable, jsonNoStore } from '@/lib/http/api';
import { limitAddress } from '@/lib/server/ip-throttle';
import { loadCampusRooms } from '@/lib/server/rooms';
import { CAMPUSES } from '@/lib/rooms/free-rooms.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Room use and teachers on a campus, from shared timetables (never who shared them). */
export async function GET(request: NextRequest) {
  const limited = await limitAddress('rooms-get', request, 600, 60_000);
  if (limited) return limited;
  const campus = request.nextUrl.searchParams.get('campus') ?? '62';
  if (!(CAMPUSES as readonly string[]).includes(campus)) return jsonNoStore({ error: 'INVALID_CAMPUS' }, 400);
  try {
    return jsonNoStore(await loadCampusRooms(campus));
  } catch {
    return databaseUnavailable();
  }
}
