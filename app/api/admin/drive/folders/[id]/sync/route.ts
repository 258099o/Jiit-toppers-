import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore } from '@/lib/http/api';
import { isId } from '@/lib/server/params';
import { syncDriveFolder } from '@/lib/server/vault-drive';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Reads a folder now. Large folders answer "partial"; call again to continue. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    return jsonNoStore(await syncDriveFolder(id, 25_000));
  } catch {
    return databaseUnavailable();
  }
}
