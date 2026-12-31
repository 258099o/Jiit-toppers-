import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { portalContextSchema } from '@/lib/portal/schemas';
import { clientIp, limitAddress, limitKey } from '@/lib/server/ip-throttle';
import { marksPdf } from '@/lib/server/portal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({
  ctx: portalContextSchema,
  registrationId: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._:@\-]+$/),
  registrationCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._\-]+$/),
}).strict();

/** The student's own marks PDF from the JIIT portal, passed through unchanged. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const limited = await limitAddress('portal-marks-pdf', request, 400, 10 * 60_000);
  if (limited) return limited;
  const parsed = await parseBody(request, schema, 8_000, 'INVALID_PORTAL_REQUEST');
  if (!parsed.ok) return parsed.response;
  const { ctx, registrationId, registrationCode } = parsed.data;
  // Nobody signs in here, so each student is told apart by portal id, on this address only.
  const over = await limitKey('portal-marks-pdf:student', `${clientIp(request)}:${ctx.instituteId}:${ctx.memberId}`, 20, 10 * 60_000);
  if (over) return over;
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
