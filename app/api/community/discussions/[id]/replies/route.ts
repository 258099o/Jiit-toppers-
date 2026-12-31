import { type NextRequest } from 'next/server';
import { isModerator } from '@/lib/auth/current-user';
import { withIdempotency } from '@/lib/http/idempotency';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { tooManyRequests } from '@/lib/server/ip-throttle';
import { createReplyWithinLimit } from '@/lib/community/create-reply.mjs';
import { prisma } from '@/lib/prisma';
import { notify } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { replyCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, replyCreateSchema, 24_000, 'INVALID_REPLY');
    if (!parsed.ok) return parsed.response;

    try {
      const discussion = await prisma.discussion.findUnique({ where: { id }, select: { id: true, title: true, authorId: true, isHidden: true } });
      if (!discussion || (discussion.isHidden && !isModerator(auth.user))) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

      const parent = parsed.data.parentId
        ? await prisma.discussionReply.findFirst({ where: { id: parsed.data.parentId, discussionId: id, isHidden: false }, select: { id: true, authorId: true } })
        : null;
      if (parsed.data.parentId && !parent) return jsonNoStore({ error: 'NOT_FOUND', message: 'This reply is no longer available in this thread.' }, 404);

      const reply = await prisma.$transaction(tx => createReplyWithinLimit(tx, {
        discussionId: id,
        authorId: auth.user.id,
        body: parsed.data.body,
        parentId: parent?.id,
        max: 20,
        windowMinutes: 10,
      }));
      if (!reply) return tooManyRequests(10 * 60, { message: 'You have posted many replies just now. Please wait up to 10 minutes before posting another.' });

      const recipients = new Set([discussion.authorId, parent?.authorId].filter((userId): userId is string => Boolean(userId && userId !== auth.user.id)));
      for (const userId of recipients) {
        await notify({
          userId,
          type: 'REPLY',
          title: `${auth.user.name ?? 'A student'} replied to your ${userId === discussion.authorId ? 'thread' : 'comment'}`,
          body: discussion.title,
          href: `/community/${id}#reply-${reply.id}`,
        });
      }
      return jsonNoStore({ reply }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
