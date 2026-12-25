import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { reportServerError } from '@/lib/observability/error-reporter';
import { getOrCreateRequestId } from '@/lib/observability/telemetry.mjs';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const clientErrorSchema = z
  .object({
    message: z.string().trim().min(1).max(400),
    digest: z.string().trim().max(120).optional(),
    path: z.string().trim().max(200).optional(),
    boundary: z.enum(['route', 'global', 'client']).default('client'),
  })
  .strict();

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
  }
  if (!(await allowAsync('telemetry:error', request, 10, 60_000))) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const bounded = await readJsonBounded(request, 4_000);
  if (!bounded.ok) {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  const parsed = clientErrorSchema.safeParse(bounded.value);
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  const requestId = getOrCreateRequestId(request.headers);
  const err = new Error(parsed.data.message) as Error & { digest?: string };
  if (parsed.data.digest) err.digest = parsed.data.digest;

  await reportServerError({
    source: `client.${parsed.data.boundary}`,
    error: err,
    requestId,
    path: parsed.data.path || '/',
    method: 'CLIENT',
  });

  return NextResponse.json({ ok: true, requestId }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
}
