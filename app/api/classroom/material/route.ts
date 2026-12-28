import { type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { loadCourseMaterial } from '@/lib/server/classroom';
import { allowAsync } from '@/lib/server/ip-throttle'

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** What a teacher posted in one of the signed-in student's own Classroom courses, for Quiz me. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('classroom-material', request, 20, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  const course = request.nextUrl.searchParams.get('course') ?? '';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(course)) return jsonNoStore({ error: 'INVALID_COURSE' }, 400);
  const response = jsonNoStore({});
  const result = await loadCourseMaterial(request, response, auth.user.id, course);
  const body = jsonNoStore(result, result.status === 'error' ? 502 : result.status === 'not-found' ? 404 : 200);
  for (const cookie of response.cookies.getAll()) body.cookies.set(cookie);
  return body;
}
