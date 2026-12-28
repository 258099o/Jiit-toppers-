import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { driveToken } from '@/lib/server/vault-drive';
import { DriveError, getEntry, isDriveId } from '@/lib/vault/drive-api.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ accountId: z.string().regex(/^[a-z0-9]{8,40}$/i), driveId: z.string().refine(isDriveId), autoPublish: z.boolean().default(true) }).strict();

/** Adds a folder to the vault. It is read on its first sync. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, schema, 2_000, 'INVALID_FOLDER');
  if (!parsed.ok) return parsed.response;
  const { accountId, driveId, autoPublish } = parsed.data;
  try {
    const entry = await getEntry(await driveToken(accountId), driveId);
    if (!entry?.folder) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const folder = await prisma.driveFolder.upsert({ where: { accountId_driveId: { accountId, driveId: entry.id } }, create: { accountId, driveId: entry.id, name: entry.name, autoPublish }, update: { name: entry.name }, select: { id: true, name: true } });
    await audit(auth.user.id, 'DRIVE_FOLDER_ADDED', 'DriveFolder', folder.id, { name: folder.name });
    return jsonNoStore({ folder }, 201);
  } catch (error) {
    return jsonNoStore({ error: error instanceof DriveError ? error.code : 'DATABASE_UNAVAILABLE' }, 503);
  }
}
