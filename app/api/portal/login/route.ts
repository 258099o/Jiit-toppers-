import { type NextRequest } from 'next/server';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { portalLoginSchema } from '@/lib/portal/schemas';
import { allow } from '@/lib/server/ip-throttle';
import { portalLogin } from '@/lib/server/portal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Exchanges the student's own portal credentials for the portal's session
 * token. The password is used for this single upstream request and is never
 * stored, logged or returned.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  if (!allow('portal-login', request, 8, 10 * 60_000)) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const parsed = await parseBody(request, portalLoginSchema, 4_000, 'INVALID_PORTAL_LOGIN');
  if (!parsed.ok) return parsed.response;

  const result = await portalLogin(parsed.data);
  if (!result.ok) {
    return jsonNoStore({ error: result.code, message: result.message }, result.code === 'PORTAL_REJECTED' ? 401 : 502);
  }
  return jsonNoStore({ session: result.data });
}
