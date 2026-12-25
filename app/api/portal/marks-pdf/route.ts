import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { portalContextSchema } from '@/lib/portal/schemas';
import { allowAsync } from '@/lib/server/ip-throttle'
import { marksPdf } from '@/lib/server/portal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  ctx: portalContextSchema,
  registrationId: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._:@\-]+$/),
  registrationCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._\-]+$/),
}).strict();

/** The student's own marks PDF from the JIIT portal, passed through unchanged. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  if (!(await allowAsync('portal-marks-pdf', request, 20, 10 * 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const parsed = await parseBody(request, schema, 8_000, 'INVALID_PORTAL_REQUEST');
  if (!parsed.ok) return parsed.response;
  const { ctx, registrationId, registrationCode } = parsed.data;
  const result = await marksPdf(ctx, registrationId, registrationCode);
  if (!result.ok) return jsonNoStore({ error: result.code }, result.code === 'SESSION_EXPIRED' ? 401 : 502);
  return new Response(result.data, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="marks-${registrationCode}.pdf"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
