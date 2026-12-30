import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, isRecordNotFound, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { clearVaultIndex } from '@/lib/server/vault-index';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, z.object({ autoPublish: z.boolean() }).strict(), 500, 'INVALID_FOLDER');
  if (!parsed.ok) return parsed.response;
  try {
    await prisma.driveFolder.update({ where: { id }, data: parsed.data });
    await audit(auth.user.id, parsed.data.autoPublish ? 'DRIVE_AUTO_PUBLISH_ON' : 'DRIVE_AUTO_PUBLISH_OFF', 'DriveFolder', id);
    return jsonNoStore({ saved: true });
  } catch (error) {
    return isRecordNotFound(error) ? jsonNoStore({ error: 'NOT_FOUND' }, 404) : databaseUnavailable();
  }
}

/** Stops publishing a folder. Its files leave the vault; nothing in Drive changes. */
export async function DELETE(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    await prisma.driveFolder.delete({ where: { id } });
    clearVaultIndex();
    await audit(auth.user.id, 'DRIVE_FOLDER_REMOVED', 'DriveFolder', id);
    return jsonNoStore({ removed: true });
  } catch (error) {
    return isRecordNotFound(error) ? jsonNoStore({ error: 'NOT_FOUND' }, 404) : databaseUnavailable();
  }
}
