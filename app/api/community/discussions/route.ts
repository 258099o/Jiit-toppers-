import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { tooManyRequests } from '@/lib/server/ip-throttle';
import { withIdempotency } from '@/lib/http/idempotency';
import { createDiscussionWithinLimit } from '@/lib/community/create-discussion.mjs';
import { prisma } from '@/lib/prisma';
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
      const discussion = await prisma.$transaction(tx => createDiscussionWithinLimit(tx, {
        authorId: auth.user.id,
        data: parsed.data,
        max: 5,
        windowMinutes: 15,
      }));
      if (!discussion) return tooManyRequests(15 * 60, { message: 'You have started several discussions just now. Please wait up to 15 minutes before starting another.' });
      return jsonNoStore({ discussion }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
