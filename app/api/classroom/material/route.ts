import { type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { loadCourseMaterial } from '@/lib/server/classroom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** What a teacher posted in one of the signed-in student's own Classroom courses, for Quiz me. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { rateLimit: { scope: 'classroom-material', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const course = request.nextUrl.searchParams.get('course') ?? '';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(course)) return jsonNoStore({ error: 'INVALID_COURSE' }, 400);
  const response = jsonNoStore({});
  const result = await loadCourseMaterial(request, response, auth.user.id, course);
  const body = jsonNoStore(result, result.status === 'error' ? 502 : result.status === 'not-found' ? 404 : 200);
  for (const cookie of response.cookies.getAll()) body.cookies.set(cookie);
  return body;
}
