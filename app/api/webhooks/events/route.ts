import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore, trackApiTiming, withTimeout } from '@/lib/http/api';
import { readTextBounded } from '@/lib/http/read-text-bounded.mjs';
import { verifyWebhookSignature } from '@/lib/http/webhook-verify.mjs';
import { enqueueJob } from '@/lib/server/queue';
import { allowAsync } from '@/lib/server/ip-throttle';
import { logStructured } from '@/lib/observability/telemetry.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WebhookEventSchema = z.object({
  eventId: z.string().trim().min(1).max(120),
  type: z.enum(['cache.invalidate', 'resource.reindex', 'ops.heartbeat']),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  return trackApiTiming('/api/webhooks/events', request, async () => {
    if (!(await allowAsync('webhook:events', request, 120, 60_000))) {
      return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
    }

    const secret = process.env.WEBHOOK_SIGNING_SECRET?.trim();
    if (!secret) {
      return jsonNoStore({ error: 'WEBHOOK_NOT_CONFIGURED' }, 503);
    }

    const bounded = await readTextBounded(request, 64_000);
    if (!bounded.ok) {
      return jsonNoStore(
        { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_BODY' },
        bounded.reason === 'TOO_LARGE' ? 413 : 400,
      );
    }

    const signatureHeader = request.headers.get('x-webhook-signature') ?? '';
    const verified = verifyWebhookSignature({
      rawBody: bounded.value,
      signatureHeader,
      secret,
    });
    if (!verified.ok) {
      logStructured({
        level: 'warn',
        event: 'webhook.signature_rejected',
        route: '/api/webhooks/events',
        status: 401,
        meta: { reason: verified.reason },
      });
      return jsonNoStore({ error: verified.reason }, 401);
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(bounded.value);
    } catch {
      return jsonNoStore({ error: 'INVALID_JSON' }, 400);
    }

    const parsed = WebhookEventSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return jsonNoStore({ error: 'INVALID_WEBHOOK_EVENT' }, 400);
    }

    const idempotencyKey = request.headers.get('idempotency-key')?.trim() || parsed.data.eventId;
    const result = await withTimeout(
      enqueueJob({
        type: parsed.data.type,
        payload: parsed.data.payload ?? {},
        idempotencyKey: `webhook:${idempotencyKey}`,
      }),
      4000,
      'webhook.enqueue',
    );

    return NextResponse.json(
      { ok: true, accepted: result.queued, duplicate: result.duplicate, jobId: result.id },
      { status: result.duplicate ? 200 : 202, headers: { 'Cache-Control': 'no-store' } },
    );
  });
}
