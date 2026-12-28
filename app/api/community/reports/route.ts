import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { tooManyRequests } from '@/lib/server/ip-throttle';
import { prisma } from '@/lib/prisma';
import { createCommunityReportWithinLimit } from '@/lib/community/create-report.mjs';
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
    const result = await prisma.$transaction(tx => createCommunityReportWithinLimit(tx, {
      reporterId: auth.user.id,
      targetType,
      targetId,
      reason,
    }));

    if (result.kind === 'missing') return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    if (result.kind === 'duplicate') return jsonNoStore({ reported: true, duplicate: true });
    if (result.kind === 'limited') return tooManyRequests(60 * 60, { message: 'You have sent many reports this hour. Please try again later.' });
    return jsonNoStore({ reported: true }, 201);
  } catch {
    return databaseUnavailable();
  }
}
