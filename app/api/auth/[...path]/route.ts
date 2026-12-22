import { NextResponse } from 'next/server';
import { getNeonAuth } from '@/lib/auth/neon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** Same-origin proxy to Neon Auth, so session cookies stay first-party. */
function forward(method: Method) {
  return (request: Request, context: Context) => {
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
