import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isAdminTotpRequired,
  isLocalAdminAuthConfigured,
  verifyAdminKey,
} from '@/lib/auth/hackathon-admin';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { limitAddress, limitKey } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

const loginSchema = z
  .object({
    adminKey: z.string().min(1).max(256),
    totpCode: z.string().regex(/^\d{6}$/).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  // One shared key, so guesses are also counted across every address.
  const limited = await limitAddress('hackathons:admin-login', request, 5, 15 * 60_000)
    ?? await limitKey('hackathons:admin-login', 'all', 30, 15 * 60_000);
  if (limited) return limited;

  if (!isLocalAdminAuthConfigured()) {
    return jsonNoStore(
      {
        error: 'ADMIN_KEY_NOT_CONFIGURED',
        message: 'Admin key sign-in is not available. Sign in with an admin account instead.',
      },
      503,
    );
  }

  const bounded = await readJsonBounded(request, 4_000);
  if (!bounded.ok) {
    return jsonNoStore({ error: 'INVALID_JSON' }, 400);
  }

  const parsed = loginSchema.safeParse(bounded.value);
  if (!parsed.success || !verifyAdminKey(parsed.data.adminKey, parsed.data.totpCode)) {
    return jsonNoStore(
      {
        error: 'INVALID_ADMIN_KEY',
        totpRequired: isAdminTotpRequired(),
        message: isAdminTotpRequired() ? 'Invalid Admin key or 2FA code.' : 'Invalid Admin key.',
      },
      401,
    );
  }

  const token = createAdminSessionToken();
  if (!token) {
    return jsonNoStore({ error: 'ADMIN_KEY_NOT_CONFIGURED' }, 503);
  }

  const response = jsonNoStore({ isAdmin: true });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    token,
    secureCookieOptions(request, { maxAge: 60 * 60 * 6, sameSite: 'strict' }),
  );
  return response;
}

export async function DELETE(request: NextRequest) {
  const limited = await limitAddress('hackathons:admin-logout', request, 30, 60_000);
  if (limited) return limited;
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  const response = jsonNoStore({ isAdmin: false });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    '',
    secureCookieOptions(request, { maxAge: 0, sameSite: 'strict' }),
  );
  return response;
}
