import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { applicationSelect } from '@/lib/server/selects';
import { applicationCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const applications = await prisma.jobApplication.findMany({ where: { userId: auth.user.id }, orderBy: { updatedAt: 'desc' }, take: 300, select: applicationSelect });
    return jsonNoStore({ applications });
  } catch {
    return databaseUnavailable();
  }
}

export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, applicationCreateSchema, 16_000, 'INVALID_APPLICATION');
  if (!parsed.ok) return parsed.response;
  try {
    const count = await prisma.jobApplication.count({ where: { userId: auth.user.id } });
    if (count >= 300) return jsonNoStore({ error: 'LIMIT_REACHED' }, 409);
    const application = await prisma.jobApplication.create({ data: { ...parsed.data, userId: auth.user.id }, select: applicationSelect });
    return jsonNoStore({ application }, 201);
  } catch {
    return databaseUnavailable();
  }
}
