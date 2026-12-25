import { type NextRequest } from 'next/server';
import { databaseUnavailable, jsonNoStore } from '@/lib/http/api';
import { allowAsync } from '@/lib/server/ip-throttle'
import { loadCampusRooms } from '@/lib/server/rooms';
import { CAMPUSES } from '@/lib/rooms/free-rooms.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Room use and teachers on a campus, from shared timetables (never who shared them). */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('rooms-get', request, 60, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const campus = request.nextUrl.searchParams.get('campus') ?? '62';
  if (!(CAMPUSES as readonly string[]).includes(campus)) return jsonNoStore({ error: 'INVALID_CAMPUS' }, 400);
  try {
    return jsonNoStore(await loadCampusRooms(campus));
  } catch {
    return databaseUnavailable();
  }
}
