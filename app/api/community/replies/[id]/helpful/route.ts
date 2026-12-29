import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { replyVoteTotals } from '@/lib/community/vote-totals';
import { replyVoteId } from '@/lib/community/votes.mjs';
import { studentDb } from '@/lib/db/as-student';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { isId } from '@/lib/server/params';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ helpful: z.boolean() }).strict();

/** Marks a reply as helpful, or takes the mark back. One per student per reply, never on their own. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'community:helpful', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, schema, 1_000, 'INVALID_VOTE');
  if (!parsed.ok) return parsed.response;

  try {
    const reply = await prisma.discussionReply.findFirst({ where: { id, isHidden: false, discussion: { isHidden: false } }, select: { authorId: true } });
    if (!reply) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    if (reply.authorId === auth.user.id) return jsonNoStore({ error: 'OWN_REPLY', message: 'You cannot mark your own reply as helpful.' }, 403);

    const key = { userId: auth.user.id, itemId: replyVoteId(id) };
    if (parsed.data.helpful) await studentDb(auth.user.id).vaultVote.createMany({ data: [key], skipDuplicates: true });
    else await studentDb(auth.user.id).vaultVote.deleteMany({ where: key });
    const count = (await replyVoteTotals([id])).get(id) ?? 0;
    return jsonNoStore({ helpful: count, voted: parsed.data.helpful });
  } catch {
    return databaseUnavailable();
  }
}
