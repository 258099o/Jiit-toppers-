import { NextResponse, type NextRequest } from 'next/server';
import { requireAppUser } from '@/lib/auth/current-user';
import { allowAsync } from '@/lib/server/ip-throttle';
import { classroomConfig, startAuthorization } from '@/lib/server/classroom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sends the signed-in student to Google to allow read-only Classroom access. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('classroom:oauth-connect', request, 10, 60000))) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  const back = new URL('/classroom', request.nextUrl.origin);
  if (!classroomConfig()) {
    back.searchParams.set('classroom', 'unconfigured');
    return NextResponse.redirect(back);
  }
  const auth = await requireAppUser();
  if (!auth.ok) return NextResponse.redirect(new URL('/sign-in?next=/classroom', request.nextUrl.origin));
  const response = NextResponse.redirect(back);
  const url = startAuthorization(request, response, auth.user.email);
  if (url) response.headers.set('Location', url.toString());
  return response;
}
