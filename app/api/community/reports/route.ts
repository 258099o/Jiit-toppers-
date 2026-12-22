import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { withinLimit } from '@/lib/server/rate-limit';
import { communityReportSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, communityReportSchema, 4_000, 'INVALID_REPORT');
  if (!parsed.ok) return parsed.response;
  const { targetType, targetId, reason } = parsed.data;

  try {
    const exists = targetType === 'DISCUSSION'
      ? await prisma.discussion.count({ where: { id: targetId } })
      : await prisma.discussionReply.count({ where: { id: targetId } });
    if (!exists) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

    const target = targetType === 'DISCUSSION' ? { discussionId: targetId } : { replyId: targetId };
    const duplicate = await prisma.discussionReport.count({ where: { ...target, reporterId: auth.user.id, resolvedAt: null } });
    if (duplicate) return jsonNoStore({ reported: true, duplicate: true });

    const allowed = await withinLimit(since => prisma.discussionReport.count({ where: { reporterId: auth.user.id, createdAt: { gte: since } } }), 10, 60);
    if (!allowed) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

    await prisma.discussionReport.create({ data: { ...target, reporterId: auth.user.id, reason } });
    return jsonNoStore({ reported: true }, 201);
  } catch {
    return databaseUnavailable();
  }
}
