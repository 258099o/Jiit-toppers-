import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { clampPage } from '@/lib/server/params';
import { FILE_STATUSES, loadDriveFiles } from '@/lib/server/vault-admin';
import { clearVaultIndex } from '@/lib/server/vault-index';
import { BRANCH_CODES } from '@/lib/study/branches.mjs';
import { VAULT_KINDS } from '@/lib/vault/classify.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request, { role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const params = request.nextUrl.searchParams;
  const status = FILE_STATUSES.find(value => value === params.get('status')) ?? 'REVIEW';
  try {
    return jsonNoStore(await loadDriveFiles({ status, q: (params.get('q') ?? '').trim().slice(0, 80), page: clampPage(params.get('page')) }));
  } catch {
    return databaseUnavailable();
  }
}

const schema = z.object({
  ids: z.array(z.string().regex(/^[a-z0-9]{8,40}$/i)).min(1).max(200),
  status: z.enum(['PUBLISHED', 'HIDDEN', 'REVIEW']).optional(),
  set: z.object({
    title: z.string().trim().min(1).max(300),
    campus: z.enum(['62', '128']).nullable(),
    branches: z.array(z.string().refine(code => (BRANCH_CODES as readonly string[]).includes(code))).max(BRANCH_CODES.length),
    semester: z.number().int().min(1).max(8).nullable(),
    subject: z.string().trim().min(1).max(120).nullable(),
    code: z.string().trim().toUpperCase().max(20).nullable(),
    kind: z.enum(VAULT_KINDS as unknown as [string, ...string[]]),
    year: z.number().int().min(2000).max(2039).nullable(),
  }).partial().strict().optional(),
}).strict().refine(value => value.status || (value.set && Object.keys(value.set).length > 0), 'Nothing to change.')
  .refine(value => !value.set?.title || value.ids.length === 1, 'Rename one file at a time.');

/** Corrects how files are filed, or shows and hides them. Corrections survive later syncs. */
export async function PATCH(request: NextRequest) {
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, schema, 20_000, 'INVALID_CHANGE');
  if (!parsed.ok) return parsed.response;
  const { ids, status, set } = parsed.data;
  try {
    const result = await prisma.driveFile.updateMany({ where: { id: { in: ids } }, data: { ...(set ?? {}), ...(set ? { edited: true } : {}), ...(status ? { status } : {}) } });
    if (!result.count) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    clearVaultIndex();
    await audit(auth.user.id, 'DRIVE_FILES_UPDATED', 'DriveFile', ids[0], { count: result.count, ...(status ? { status } : {}), fields: Object.keys(set ?? {}) });
    return jsonNoStore({ updated: result.count });
  } catch {
    return databaseUnavailable();
  }
}
