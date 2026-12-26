import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireHackathonAdmin } from '@/lib/auth/hackathon-admin';
import { removeHackathonByAdmin, reviewOrUpdateHackathon } from '@/lib/hackathon-store';
import { verifyHackathonUrlServer } from '@/lib/hackathon-url-check';
import { validateHackathonSubmission } from '@/lib/hackathon-validation';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}

const adminActionSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT', 'UPDATE']),
    rejectionReason: z.string().trim().max(300).optional(),
    updates: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await allowAsync('hackathons:admin-update', request, 30, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  const admin = await requireHackathonAdmin();
  if (!admin.ok) {
    return jsonNoStore({ error: admin.code }, admin.status);
  }

  const { id } = await context.params;
  if (!isValidId(id)) {
    return jsonNoStore({ error: 'INVALID_HACKATHON_ID' }, 400);
  }

  const bounded = await readJsonBounded(request, 32_000);
  if (!bounded.ok) {
    return jsonNoStore(
      { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      bounded.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }

  const parsed = adminActionSchema.safeParse(bounded.value);
  if (!parsed.success) {
    return jsonNoStore({ error: 'INVALID_ADMIN_ACTION' }, 400);
  }

  let validatedUpdates;
  let urlCheckStatus: string | undefined;

  if (parsed.data.updates !== undefined) {
    const validated = validateHackathonSubmission(parsed.data.updates);
    if (!validated.ok) {
      return jsonNoStore({ error: validated.code, message: validated.error }, 400);
    }
    const urlCheck = await verifyHackathonUrlServer(validated.data.url);
    if (!urlCheck.ok) {
      return jsonNoStore({ error: urlCheck.code, message: urlCheck.error }, 400);
    }
    validatedUpdates = validated.data;
    urlCheckStatus = urlCheck.checkStatus;
  }

  try {
    const result = await reviewOrUpdateHackathon(id, {
      action: parsed.data.action,
      updates: validatedUpdates,
      urlCheckStatus,
      rejectionReason: parsed.data.rejectionReason,
      adminId: admin.admin.id,
    });
    if (!result.ok) {
      const status = result.code === 'DUPLICATE_HACKATHON' ? 409 : 404;
      return jsonNoStore({ error: result.code, message: result.error }, status);
    }
    return jsonNoStore({ hackathon: result.record });
  } catch {
    return jsonNoStore({ error: 'ADMIN_UPDATE_FAILED' }, 503);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await allowAsync('hackathons:admin-delete', request, 10, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }

  const admin = await requireHackathonAdmin();
  if (!admin.ok) {
    return jsonNoStore({ error: admin.code }, admin.status);
  }

  const { id } = await context.params;
  if (!isValidId(id)) {
    return jsonNoStore({ error: 'INVALID_HACKATHON_ID' }, 400);
  }

  try {
    const result = await removeHackathonByAdmin(id, admin.admin.id);
    if (!result.ok) {
      const status = result.code === 'DUPLICATE_HACKATHON' ? 409 : 404;
      return jsonNoStore({ error: result.code, message: result.error }, status);
    }
    return jsonNoStore({ deleted: true, id });
  } catch {
    return jsonNoStore({ error: 'ADMIN_DELETE_FAILED' }, 503);
  }
}
