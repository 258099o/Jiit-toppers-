import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { resumeSelect } from '@/lib/server/selects';
import { resumeCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const resumes = await prisma.resumeVersion.findMany({ where: { userId: auth.user.id }, orderBy: [{ isPrimary: 'desc' }, { updatedAt: 'desc' }], select: resumeSelect });
    return jsonNoStore({ resumes });
  } catch {
    return databaseUnavailable();
  }
}

/** Resume versions are links (e.g. Google Drive) the student controls; files are not uploaded here. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, resumeCreateSchema, 8_000, 'INVALID_RESUME');
  if (!parsed.ok) return parsed.response;
  try {
    const count = await prisma.resumeVersion.count({ where: { userId: auth.user.id } });
    if (count >= 30) return jsonNoStore({ error: 'LIMIT_REACHED' }, 409);
    const isPrimary = parsed.data.isPrimary || count === 0;
    const resume = await prisma.$transaction(async tx => {
      if (isPrimary) await tx.resumeVersion.updateMany({ where: { userId: auth.user.id, isPrimary: true }, data: { isPrimary: false } });
      return tx.resumeVersion.create({ data: { ...parsed.data, isPrimary, userId: auth.user.id }, select: resumeSelect });
    });
    return jsonNoStore({ resume }, 201);
  } catch {
    return databaseUnavailable();
  }
}
