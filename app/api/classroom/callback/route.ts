import { NextResponse, type NextRequest } from 'next/server';
import { requireAppUser } from '@/lib/auth/current-user';
import { allowAsync } from '@/lib/server/ip-throttle';
import { finishAuthorization, stateMatches } from '@/lib/server/classroom';
import { finishDriveConnect, isDriveState } from '@/lib/server/vault-drive';
import { isSignInState } from '@/lib/auth/google-flow.mjs';
import { finishGoogleSignIn } from '@/lib/server/google-sign-in';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Google redirects here after a student signs in, after they allow (or refuse)
 * Classroom access, and after an admin connects a Drive account for the Study
 * Vault. All use this one address so only one has to be registered with Google.
 */
export async function GET(request: NextRequest) {
  if (isSignInState(request.nextUrl.searchParams.get('state'))) {
    if (!(await allowAsync('signin:google-return', request, 60, 60000))) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
    return finishGoogleSignIn(request);
  }
  if (!(await allowAsync('classroom:oauth-callback', request, 20, 60000))) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  if (isDriveState(request.nextUrl.searchParams.get('state'))) return finishDriveConnect(request);
  const back = new URL('/classroom', request.nextUrl.origin);
  const params = request.nextUrl.searchParams;
  const auth = await requireAppUser();
  if (!auth.ok) return NextResponse.redirect(new URL('/sign-in?next=/classroom', request.nextUrl.origin));
  const code = params.get('code');
  if (!code || !stateMatches(request, params.get('state'))) {
    back.searchParams.set('classroom', params.get('error') === 'access_denied' ? 'denied' : 'failed');
    return NextResponse.redirect(back);
  }
  const response = NextResponse.redirect(back);
  const ok = await finishAuthorization(request, response, code, auth.user.id);
  back.searchParams.set('classroom', ok ? 'connected' : 'failed');
  response.headers.set('Location', back.toString());
  return response;
}
