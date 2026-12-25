import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { withIdempotency } from '@/lib/http/idempotency';
import { prisma } from '@/lib/prisma';
import { withinLimit } from '@/lib/server/rate-limit';
import { discussionCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;

  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, discussionCreateSchema, 40_000, 'INVALID_DISCUSSION');
    if (!parsed.ok) return parsed.response;

    try {
      const allowed = await withinLimit(since => prisma.discussion.count({ where: { authorId: auth.user.id, createdAt: { gte: since } } }), 5, 15);
      if (!allowed) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

      const discussion = await prisma.discussion.create({
        data: { ...parsed.data, authorId: auth.user.id },
        select: { id: true },
      });
      return jsonNoStore({ discussion }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
