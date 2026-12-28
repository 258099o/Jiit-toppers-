import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { tooManyRequests } from '@/lib/server/ip-throttle';
import { createPlacementExperience } from '@/lib/careers/create-placement-experience.mjs';
import { withIdempotency } from '@/lib/http/idempotency';
import { prisma } from '@/lib/prisma';
import { experienceCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Students submit interview experiences; they stay private until a moderator approves them. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, experienceCreateSchema, 60_000, 'INVALID_EXPERIENCE');
    if (!parsed.ok) return parsed.response;
    const { company, ...rest } = parsed.data;

    try {
      const result = await prisma.$transaction(tx => createPlacementExperience(tx, {
        authorId: auth.user.id,
        company,
        experience: rest,
        maxPerHour: 3,
      }));
      if (result.kind === 'limited') return tooManyRequests(60 * 60, { message: 'You have shared several experiences this hour. Please try again later.' });
      return jsonNoStore({ experience: result.experience, status: 'PENDING_REVIEW' }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
