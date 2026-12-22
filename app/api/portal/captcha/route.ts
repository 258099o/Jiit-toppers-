import { type NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/http/api';
import { allow } from '@/lib/server/ip-throttle';
import { fetchCaptcha } from '@/lib/server/portal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A fresh captcha from the JIIT portal, for the student to solve themselves. */
export async function GET(request: NextRequest) {
  if (!allow('portal-captcha', request, 30, 10 * 60_000)) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const result = await fetchCaptcha();
  if (!result.ok) return jsonNoStore({ error: result.code }, 502);
  return jsonNoStore(result.data);
}
