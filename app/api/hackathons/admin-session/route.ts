import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isLocalAdminAuthConfigured,
  verifyAdminKey,
} from '@/lib/auth/hackathon-admin';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';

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
  })
  .strict();

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  if (!isLocalAdminAuthConfigured()) {
    return jsonNoStore(
      {
        error: 'ADMIN_KEY_NOT_CONFIGURED',
        message:
          'Server admin key is not configured. Sign in with an ADMIN Supabase account or configure HACKATHON_ADMIN_KEY in .env.local.',
      },
      503,
    );
  }

  const bounded = await readJsonBounded(request, 4_000);
  if (!bounded.ok) {
    return jsonNoStore({ error: 'INVALID_JSON' }, 400);
  }

  const parsed = loginSchema.safeParse(bounded.value);
  if (!parsed.success || !verifyAdminKey(parsed.data.adminKey)) {
    return jsonNoStore(
      { error: 'INVALID_ADMIN_KEY', message: 'Invalid Admin key.' },
      401,
    );
  }

  const token = createAdminSessionToken();
  if (!token) {
    return jsonNoStore({ error: 'ADMIN_KEY_NOT_CONFIGURED' }, 503);
  }

  const response = jsonNoStore({ isAdmin: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 6,
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  const response = jsonNoStore({ isAdmin: false });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
