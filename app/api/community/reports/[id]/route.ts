import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { reportResolutionSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await allowAsync('community:report-resolution', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, reportResolutionSchema, 1_000);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await prisma.discussionReport.updateMany({ where: { id, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedById: auth.user.id } });
    if (result.count === 0) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    await audit(auth.user.id, 'REPORT_RESOLVED', 'DiscussionReport', id);
    return jsonNoStore({ resolved: true });
  } catch {
    return databaseUnavailable();
  }
}
