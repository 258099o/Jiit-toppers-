import { after, NextResponse, type NextRequest } from 'next/server';
import { requireAppUser } from '@/lib/auth/current-user';
import {
  isCurrentRequestAdmin,
  isLocalAdminAuthConfigured,
} from '@/lib/auth/hackathon-admin';
import {
  listHackathonsForDashboard,
  shouldSyncAutoDiscoveredHackathons,
  submitHackathonRequest,
  syncAutoDiscoveredHackathons,
} from '@/lib/hackathon-store';
import { verifyHackathonUrlServer } from '@/lib/hackathon-url-check';
import { validateHackathonSubmission } from '@/lib/hackathon-validation';
import { withIdempotency } from '@/lib/http/idempotency';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { clientIp, limitAddress, limitCaller } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

export async function GET(request: NextRequest) {
  const limited = await limitAddress('hackathons:get', request, 600, 60_000);
  if (limited) return limited;

  try {
    const isAdmin = await isCurrentRequestAdmin();
    const snapshot = await listHackathonsForDashboard(isAdmin);

    if (shouldSyncAutoDiscoveredHackathons()) {
      after(async () => {
        await syncAutoDiscoveredHackathons({ force: false }).catch(() => undefined);
      });
    }

    const pageParam = Number(request.nextUrl.searchParams.get('page'));
    const limitParam = Number(request.nextUrl.searchParams.get('limit'));
    const hasPagination = Number.isInteger(pageParam) && pageParam > 0 && Number.isInteger(limitParam) && limitParam > 0;
    const total = snapshot.hackathons.length;
    const limit = hasPagination ? Math.min(limitParam, 100) : total || 100;
    const page = hasPagination ? pageParam : 1;
    const hackathons = hasPagination
      ? snapshot.hackathons.slice((page - 1) * limit, page * limit)
      : snapshot.hackathons;

    return jsonNoStore({
      hackathons,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
      isAdmin,
      adminAuthConfigured: isLocalAdminAuthConfigured(),
      pendingRequests: isAdmin ? snapshot.pendingRequests : [],
      purgedCount: snapshot.purgedCount,
    });
  } catch {
    return jsonNoStore({ error: 'HACKATHONS_UNAVAILABLE' }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  const crowded = await limitAddress('hackathons:submit', request, 160, 15 * 60_000);
  if (crowded) return crowded;

  const appUser = await requireAppUser();
  const over = await limitCaller('hackathons:submit', request, appUser.ok ? appUser.user.id : null, { account: 8, visitors: 24, windowMs: 15 * 60_000 });
  if (over) return over;
  const actorKey = appUser.ok ? appUser.user.id : `ip:${clientIp(request)}`;

  return withIdempotency(request, actorKey, async () => {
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

    const submitPayload = {
      ...validated.data,
      submittedByName:
        validated.data.submittedByName || (appUser.ok && appUser.user.name ? appUser.user.name : ''),
    };

    try {
      const result = await submitHackathonRequest(submitPayload, {
        sourceKind: 'STUDENT_REQUEST',
        urlCheckStatus: urlCheck.checkStatus,
        submittedById: appUser.ok ? appUser.user.id : null,
        submittedByEmail: appUser.ok ? appUser.user.email : null,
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
            urlCheckStatus: result.record.urlCheckStatus,
            submittedByName: result.record.submittedByName,
          },
          message:
            'Request sent to Admin for verification. Once approved, your name will appear as "Suggested by ' +
            (result.record.submittedByName || 'JIIT Student') +
            '".',
        },
        201,
      );
    } catch {
      return jsonNoStore({ error: 'HACKATHON_SUBMIT_FAILED' }, 503);
    }
  });
}
