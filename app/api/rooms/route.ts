import { type NextRequest } from 'next/server';
import { databaseUnavailable, jsonNoStore } from '@/lib/http/api';
import { isDatabaseConfigured } from '@/lib/prisma';
import { limitAddress } from '@/lib/server/ip-throttle';
import { loadCampusRooms } from '@/lib/server/rooms';
import { CAMPUSES } from '@/lib/rooms/free-rooms.mjs';
import { masterCampusRooms } from '@/lib/timetable/master-query.mjs';
import { masterAllSchedules } from '@/lib/timetable/master-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Room use and teachers on a campus, from shared timetables (never who shared them). */
export async function GET(request: NextRequest) {
  const limited = await limitAddress('rooms-get', request, 600, 60_000);
  if (limited) return limited;
  const campus = request.nextUrl.searchParams.get('campus') ?? '62';
  if (!(CAMPUSES as readonly string[]).includes(campus)) return jsonNoStore({ error: 'INVALID_CAMPUS' }, 400);
  if (!isDatabaseConfigured()) {
    return jsonNoStore({ ...masterCampusRooms(masterAllSchedules,campus), configured: false });
  }
  try {
    return jsonNoStore({ ...(await loadCampusRooms(campus)), configured: true });
  } catch {
    return databaseUnavailable();
  }
}
