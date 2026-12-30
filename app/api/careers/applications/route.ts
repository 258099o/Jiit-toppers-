import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { withIdempotency } from '@/lib/http/idempotency';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { applicationSelect } from '@/lib/server/selects';
import { applicationCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const applications = await studentDb(auth.user.id).jobApplication.findMany({ where: { userId: auth.user.id }, orderBy: { updatedAt: 'desc' }, take: 300, select: applicationSelect });
    return jsonNoStore({ applications });
  } catch {
    return databaseUnavailable();
  }
}

export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, applicationCreateSchema, 16_000, 'INVALID_APPLICATION');
    if (!parsed.ok) return parsed.response;
    try {
      const application = await asStudent(auth.user.id, async tx => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`application-quota:${auth.user.id}`})) IS NOT NULL AS locked`;
        const count = await tx.jobApplication.count({ where: { userId: auth.user.id } });
        if (count >= 300) return null;
        return tx.jobApplication.create({ data: { ...parsed.data, userId: auth.user.id }, select: applicationSelect });
      });
      if (!application) return jsonNoStore({ error: 'LIMIT_REACHED' }, 409);
      return jsonNoStore({ application }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
