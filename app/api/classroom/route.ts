import { type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { loadClassroom } from '@/lib/server/classroom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The signed-in student's own Google Classroom courses, due work and announcements. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { rateLimit: { scope: 'classroom', max: 30, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const response = jsonNoStore({});
  const result = await loadClassroom(request, response, auth.user.id);
  const body = jsonNoStore(result, result.status === 'error' ? 502 : 200);
  // Carry over a refreshed token cookie, if one was set.
  for (const cookie of response.cookies.getAll()) body.cookies.set(cookie);
  return body;
}
