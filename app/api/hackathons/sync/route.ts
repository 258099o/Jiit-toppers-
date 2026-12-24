import { NextResponse, type NextRequest } from 'next/server';
import { isCurrentRequestAdmin, verifySystemSyncBearer } from '@/lib/auth/hackathon-admin';
import { listHackathonsForDashboard, syncAutoDiscoveredHackathons } from '@/lib/hackathon-store';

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
 * runs automatic level/scope/track classification, and appends non-duplicates.
 */
export async function POST(request: NextRequest) {
  const hasSyncSecret = verifySystemSyncBearer(request.headers.get('authorization'));
  if (!hasSyncSecret && request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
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
