import { type NextRequest } from 'next/server';
import { ROLE_INFO, roleChangeProblem } from '@/lib/auth/roles.mjs';
import { databaseUnavailable, guard, isRecordNotFound, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { notify } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { roleChangeSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Changes what another account may do. The change and its audit record are saved together. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const auth = await guard(request, { mutate: true, role: 'ADMIN', rateLimit: { scope: 'admin-people:role', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, roleChangeSchema, 1_000, 'INVALID_ROLE');
  if (!parsed.ok) return parsed.response;
  const { role } = parsed.data;
  const problem = roleChangeProblem(auth.user, { id }, role);
  if (problem) return jsonNoStore({ error: problem }, problem === 'INVALID_ROLE' ? 400 : 403);

  try {
    const changed = await prisma.$transaction(async tx => {
      const before = await tx.user.findUniqueOrThrow({ where: { id }, select: { role: true } });
      if (before.role === role) return false;
      await tx.user.update({ where: { id }, data: { role } });
      await tx.auditEvent.create({ data: { actorId: auth.user.id, action: 'ROLE_CHANGED', entityType: 'user', entityId: id, metadata: { from: before.role, to: role } } });
      return true;
    });
    if (changed) await notify({ userId: id, type: 'MODERATION', title: `Your role is now ${ROLE_INFO[role].label}`, body: ROLE_INFO[role].can, href: '/account' });
    return jsonNoStore({ role });
  } catch (error) {
    if (isRecordNotFound(error)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return databaseUnavailable();
  }
}
