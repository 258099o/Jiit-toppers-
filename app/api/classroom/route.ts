import { type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { loadClassroom } from '@/lib/server/classroom';
import { allowAsync } from '@/lib/server/ip-throttle'

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The signed-in student's own Google Classroom courses, due work and announcements. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('classroom', request, 30, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  const response = jsonNoStore({});
  const result = await loadClassroom(request, response, auth.user.id);
  const body = jsonNoStore(result, result.status === 'error' ? 502 : 200);
  // Carry over a refreshed token cookie, if one was set.
  for (const cookie of response.cookies.getAll()) body.cookies.set(cookie);
  return body;
}
