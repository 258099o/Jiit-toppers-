import { NextResponse, type NextRequest } from 'next/server';
import { isModerator, requireAppUser } from '@/lib/auth/current-user';
import { isCurrentRequestAdmin, verifySystemSyncBearer } from '@/lib/auth/hackathon-admin';
import { listHackathonsForDashboard, syncAutoDiscoveredHackathons } from '@/lib/hackathon-store';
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
 * Syncs upcoming major hackathons from official Devfolio & Unstop APIs,
 * restricted to Admins/Moderators or authorized system sync secret callers.
 */
export async function POST(request: NextRequest) {
  if (!(await allowAsync('hackathons:sync', request, 6, 60_000))) {
    return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  }

  const hasSyncSecret = verifySystemSyncBearer(request.headers.get('authorization'));
  if (!hasSyncSecret) {
    if (request.headers.get('origin') !== request.nextUrl.origin) {
      return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
    }
    const [isAdmin, appUser] = await Promise.all([isCurrentRequestAdmin(), requireAppUser()]);
    const canSync = isAdmin || (appUser.ok && isModerator(appUser.user));
    if (!canSync) {
      return jsonNoStore({ error: 'FORBIDDEN' }, 403);
    }
  }

  try {
    const sync = await syncAutoDiscoveredHackathons({ force: true });
    const isAdmin = await isCurrentRequestAdmin();
    const snapshot = await listHackathonsForDashboard(isAdmin);

    return jsonNoStore({
      ...sync,
      hackathons: snapshot.hackathons,
      isAdmin,
      pendingRequests: isAdmin ? snapshot.pendingRequests : [],
      purgedCount: snapshot.purgedCount,
    });
  } catch {
    return jsonNoStore({ error: 'HACKATHON_SYNC_FAILED' }, 503);
  }
}
