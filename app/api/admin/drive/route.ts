import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore } from '@/lib/http/api';
import { loadDriveOverview } from '@/lib/server/vault-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Connected accounts, their folders and how much of each is listed. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  try {
    return jsonNoStore(await loadDriveOverview());
  } catch {
    return databaseUnavailable();
  }
}
