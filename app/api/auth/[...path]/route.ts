import { NextResponse, type NextRequest } from 'next/server';
import { isPasswordPath } from '@/lib/auth/google-flow.mjs';
import { getNeonAuth } from '@/lib/auth/neon';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** Same-origin proxy to Neon Auth, so session cookies stay first-party with rate limits. */
function forward(method: Method) {
  return async (request: Request, context: Context) => {
    if (isPasswordPath((await context.params).path)) return NextResponse.json({ error: 'PASSWORD_SIGN_IN_OFF' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    if (method !== 'GET') {
      const nextReq = request as unknown as NextRequest;
      if (!(await allowAsync(`auth:${method}`, nextReq, 40, 60_000))) {
        return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
      }
    }
    const auth = getNeonAuth();
    if (!auth) return NextResponse.json({ error: 'AUTH_NOT_CONFIGURED' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    return auth.handler()[method](request, context);
  };
}

export const GET = forward('GET');
export const POST = forward('POST');
export const PUT = forward('PUT');
export const DELETE = forward('DELETE');
export const PATCH = forward('PATCH');
