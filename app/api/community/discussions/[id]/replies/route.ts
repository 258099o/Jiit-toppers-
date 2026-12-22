import { type NextRequest } from 'next/server';
import { isModerator } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { notify } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { withinLimit } from '@/lib/server/rate-limit';
import { replyCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, replyCreateSchema, 24_000, 'INVALID_REPLY');
  if (!parsed.ok) return parsed.response;

  try {
    const discussion = await prisma.discussion.findUnique({ where: { id }, select: { id: true, title: true, authorId: true, isHidden: true } });
    if (!discussion || (discussion.isHidden && !isModerator(auth.user))) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

    const allowed = await withinLimit(since => prisma.discussionReply.count({ where: { authorId: auth.user.id, createdAt: { gte: since } } }), 20, 10);
    if (!allowed) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

    const reply = await prisma.$transaction(async tx => {
      const created = await tx.discussionReply.create({
        data: { discussionId: id, authorId: auth.user.id, body: parsed.data.body },
        select: { id: true },
      });
      await tx.discussion.update({ where: { id }, data: { lastActivityAt: new Date() } });
      return created;
    });

    if (discussion.authorId && discussion.authorId !== auth.user.id) {
      await notify({
        userId: discussion.authorId,
        type: 'REPLY',
        title: `${auth.user.name ?? 'A student'} replied to your thread`,
        body: discussion.title,
        href: `/community/${id}#reply-${reply.id}`,
      });
    }
    return jsonNoStore({ reply }, 201);
  } catch {
    return databaseUnavailable();
  }
}
