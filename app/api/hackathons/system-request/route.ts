import { NextResponse, type NextRequest } from 'next/server';
import {
  requireHackathonAdmin,
  verifySystemSyncBearer,
} from '@/lib/auth/hackathon-admin';
import { submitHackathonRequest } from '@/lib/hackathon-store';
import { verifyHackathonUrlServer } from '@/lib/hackathon-url-check';
import { validateHackathonSubmission } from '@/lib/hackathon-validation';
import { verifyWebhookSignature } from '@/lib/http/webhook-verify.mjs';
import { readTextBounded } from '@/lib/http/read-text-bounded.mjs';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

/**
 * Automated / external system feed endpoint.
 * SECURITY INVARIANT: Even authenticated system requests ONLY create PENDING items.
 * Supports either `Authorization: Bearer` or signed HMAC `x-webhook-signature` (`t=...,v1=...`).
 */
export async function POST(request: NextRequest) {
  if (!(await allowAsync('hackathons:system-request', request, 20, 60_000))) {
    return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  }

  const boundedBody = await readTextBounded(request, 32_000);
  if (!boundedBody.ok) {
    return jsonNoStore(
      { error: boundedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_BODY' },
      boundedBody.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const rawBody = boundedBody.value;

  const webhookSigHeader = request.headers.get('x-webhook-signature');
  const syncSecret = process.env.HACKATHON_SYNC_SECRET?.trim() || '';
  const hasWebhookSig = Boolean(
    webhookSigHeader && syncSecret.length >= 16 && verifyWebhookSignature({ rawBody, signatureHeader: webhookSigHeader, secret: syncSecret }).ok,
  );
  const hasSyncSecret = hasWebhookSig || verifySystemSyncBearer(request.headers.get('authorization'));

  let actorId: string | null = null;
  let actorEmail: string | null = 'system-feed';

  if (!hasSyncSecret) {
    if (request.headers.get('origin') !== request.nextUrl.origin) {
      return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
    }
    const admin = await requireHackathonAdmin();
    if (!admin.ok) {
      return jsonNoStore({ error: admin.code }, admin.status);
    }
    actorId = admin.admin.id;
    actorEmail = admin.admin.email;
  }

  let bodyJson: unknown;
  try {
    bodyJson = JSON.parse(rawBody);
  } catch {
    return jsonNoStore({ error: 'INVALID_JSON' }, 400);
  }

  const validated = validateHackathonSubmission(bodyJson);
  if (!validated.ok) {
    return jsonNoStore({ error: validated.code, message: validated.error }, 400);
  }

  const urlCheck = await verifyHackathonUrlServer(validated.data.url);
  if (!urlCheck.ok) {
    return jsonNoStore({ error: urlCheck.code, message: urlCheck.error }, 400);
  }

  try {
    const result = await submitHackathonRequest(validated.data, {
      sourceKind: 'SYSTEM_REQUEST',
      urlCheckStatus: urlCheck.checkStatus,
      submittedById: actorId,
      submittedByEmail: actorEmail,
    });

    if (!result.ok) {
      return jsonNoStore({ error: result.code, message: result.error }, 409);
    }

    return jsonNoStore(
      {
        request: {
          id: result.record.id,
          title: result.record.title,
          moderationStatus: result.record.moderationStatus,
          sourceKind: result.record.sourceKind,
          urlCheckStatus: result.record.urlCheckStatus,
        },
        message: 'System request queued as PENDING for Admin verification.',
      },
      201,
    );
  } catch {
    return jsonNoStore({ error: 'SYSTEM_REQUEST_FAILED' }, 503);
  }
}
