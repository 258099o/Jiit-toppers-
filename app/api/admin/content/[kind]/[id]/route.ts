import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import type { ZodType } from 'zod';
import { databaseUnavailable, guard, isRecordNotFound, jsonNoStore, parseBody } from '@/lib/http/api';
import { deleteContent, isContentKind, updateContent } from '@/lib/server/admin-content';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { ADMIN_CONTENT_SCHEMAS } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ kind: string; id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  if (!(await allowAsync('admin-content:update', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const { kind, id } = await params;
  if (!isContentKind(kind) || !isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, ADMIN_CONTENT_SCHEMAS[kind] as ZodType<Record<string, unknown>>, 40_000, 'INVALID_CONTENT');
  if (!parsed.ok) return parsed.response;

  try {
    const item = await updateContent(kind, id, parsed.data as Record<string, unknown>, auth.user.id);
    await audit(auth.user.id, 'CONTENT_UPDATED', kind, id);
    return jsonNoStore({ item });
  } catch (error) {
    if (isRecordNotFound(error)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return databaseUnavailable();
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  if (!(await allowAsync('admin-content:delete', request, 10, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const { kind, id } = await params;
  if (!isContentKind(kind) || !isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const auth = await guard(request, { mutate: true, role: 'ADMIN' });
  if (!auth.ok) return auth.response;
  try {
    await deleteContent(kind, id);
    await audit(auth.user.id, 'CONTENT_DELETED', kind, id);
    return jsonNoStore({ deleted: true });
  } catch (error) {
    if (isRecordNotFound(error)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return databaseUnavailable();
  }
}
