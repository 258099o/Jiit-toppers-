import { NextResponse, type NextRequest } from 'next/server';
import {
  requireHackathonAdmin,
  verifySystemSyncBearer,
} from '@/lib/auth/hackathon-admin';
import { submitHackathonRequest } from '@/lib/hackathon-store';
import { verifyHackathonUrlServer } from '@/lib/hackathon-url-check';
import { validateHackathonSubmission } from '@/lib/hackathon-validation';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';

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
 * Nothing is ever auto-published to the dashboard without explicit Admin approval.
 */
export async function POST(request: NextRequest) {
  const hasSyncSecret = verifySystemSyncBearer(request.headers.get('authorization'));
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

  const bounded = await readJsonBounded(request, 32_000);
  if (!bounded.ok) {
    return jsonNoStore(
      { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      bounded.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }

  const validated = validateHackathonSubmission(bounded.value);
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
