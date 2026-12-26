import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { NextResponse } from 'next/server';
import { activeAuthProvider, isAuthCookie, signOutEverywhere } from '@/lib/auth/identity';
import { guard, jsonNoStore } from '@/lib/http/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Signs the student out of every device by revoking all their sessions. */
export async function DELETE(request: NextRequest) {
  if (!(await allowAsync('settings:sessions-revoke', request, 5, 600000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  if (!activeAuthProvider()) return jsonNoStore({ error: 'AUTH_NOT_CONFIGURED' }, 503);
  if (!(await signOutEverywhere())) return jsonNoStore({ error: 'AUTH_UNAVAILABLE' }, 503);

  const response = NextResponse.json({ signedOut: true }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  for (const cookie of request.cookies.getAll()) {
    if (isAuthCookie(cookie.name)) response.cookies.delete(cookie.name);
  }
  return response;
}
