import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { withinLimit } from '@/lib/server/rate-limit';
import { experienceCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Students submit interview experiences; they stay private until a moderator approves them. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, experienceCreateSchema, 60_000, 'INVALID_EXPERIENCE');
  if (!parsed.ok) return parsed.response;
  const { company, ...rest } = parsed.data;

  try {
    const allowed = await withinLimit(since => prisma.placementExperience.count({ where: { authorId: auth.user.id, createdAt: { gte: since } } }), 3, 60);
    if (!allowed) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

    // Company rows created by students are COMMUNITY-trust until an admin verifies them.
    const existing = await prisma.company.findFirst({ where: { name: { equals: company, mode: 'insensitive' } }, select: { id: true } });
    const companyId = existing?.id ?? (await prisma.company.create({ data: { name: company, trust: 'COMMUNITY' }, select: { id: true } })).id;

    const experience = await prisma.placementExperience.create({
      data: { ...rest, companyId, authorId: auth.user.id, trust: 'COMMUNITY', isApproved: false },
      select: { id: true },
    });
    return jsonNoStore({ experience, status: 'PENDING_REVIEW' }, 201);
  } catch {
    return databaseUnavailable();
  }
}
