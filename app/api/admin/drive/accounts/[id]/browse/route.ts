import { type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { isId } from '@/lib/server/params';
import { driveToken } from '@/lib/server/vault-drive';
import { DriveError, isDriveId, listFolder, listSharedFolders } from '@/lib/vault/drive-api.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Folders inside a folder of a connected account, for choosing what to publish. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const folder = request.nextUrl.searchParams.get('folder') ?? 'root';
  if (!isId(id) || !isDriveId(folder)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    const token = await driveToken(id);
    const entries = folder === 'shared' ? await listSharedFolders(token) : (await listFolder(token, folder, { foldersOnly: true })).entries;
    return jsonNoStore({ folders: entries.map(entry => ({ id: entry.id, name: entry.name })) });
  } catch (error) {
    return jsonNoStore({ error: error instanceof DriveError ? error.code : 'DRIVE_UNAVAILABLE' }, 503);
  }
}
