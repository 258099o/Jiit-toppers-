import { NextResponse, type NextRequest } from 'next/server';
import { classroomConfig, startAuthorization } from '@/lib/server/classroom';
import { guard } from '@/lib/http/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sends the signed-in student to Google to allow read-only Classroom access. */
export async function GET(request: NextRequest) {
  const back = new URL('/classroom', request.nextUrl.origin);
  if (!classroomConfig()) {
    back.searchParams.set('classroom', 'unconfigured');
    return NextResponse.redirect(back);
  }
  const auth = await guard(request, { rateLimit: { scope: 'classroom:oauth-connect', max: 10, windowMs: 60_000 } });
  if (!auth.ok) return auth.response.status === 429 ? auth.response : NextResponse.redirect(new URL('/sign-in?next=/classroom', request.nextUrl.origin));
  const response = NextResponse.redirect(back);
  const url = startAuthorization(request, response, auth.user.email);
  if (url) response.headers.set('Location', url.toString());
  return response;
}
