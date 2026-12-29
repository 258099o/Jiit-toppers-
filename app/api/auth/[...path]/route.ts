import { NextResponse, type NextRequest } from 'next/server';
import { isPasswordPath } from '@/lib/auth/google-flow.mjs';
import { getNeonAuth } from '@/lib/auth/neon';
import { emailKey, relayLimits } from '@/lib/auth/relay-limits.mjs';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { limitAddress, limitKey } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Same-origin proxy to Neon Auth, so session cookies stay first-party with rate limits. */
function forward(method: Method) {
  return async (request: Request, context: Context) => {
    const { path } = await context.params;
    if (isPasswordPath(path)) return refuse('PASSWORD_SIGN_IN_OFF', 403);
    if (method !== 'GET') {
      const limits = relayLimits(path);
      if (!limits) return refuse('NOT_FOUND', 404);
      const { address, email } = limits;
      const crowded = await limitAddress(address.scope, request as NextRequest, address.max, address.windowMs);
      if (crowded) return crowded;
      if (email) {
        const body = await readJsonBounded(request, 8_000);
        const key = body.ok ? emailKey(request.headers.get('content-type'), body.value) : null;
        if (!body.ok || !key) return refuse('INVALID_REQUEST', 400);
        const over = await limitKey(email.scope, key, email.max, email.windowMs);
        if (over) return over;
        // Send on exactly what was counted.
        const headers = new Headers(request.headers);
        headers.delete('content-length');
        request = new Request(request.url, { method, headers, body: JSON.stringify(body.value) });
      }
    }
    const auth = getNeonAuth();
    if (!auth) return refuse('AUTH_NOT_CONFIGURED', 503);
    return auth.handler()[method](request, context);
  };
}

export const GET = forward('GET');
export const POST = forward('POST');
export const PUT = forward('PUT');
export const DELETE = forward('DELETE');
export const PATCH = forward('PATCH');
