import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { createWithinUserQuota } from '@/lib/academic/create-within-user-quota.mjs';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { guard } from '@/lib/http/api';
import { forgetUserAcademics, getCachedAcademicTerms, setCachedAcademicTerms } from '@/lib/server/academic-cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function GET(request: NextRequest) {
  const auth = await guard(request, { rateLimit: { scope: 'academic-terms:get', max: 120, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;

  try {
    const cached = await getCachedAcademicTerms<unknown[]>(auth.user.id);
    if (cached) return jsonNoStore({ terms: cached });

    const terms = await studentDb(auth.user.id).academicTerm.findMany({
      where: { userId: auth.user.id },
      orderBy: [{ academicYear: 'desc' }, { semesterNumber: 'desc' }],
      include: {
        _count: { select: { subjects: true, gradeRecords: true, attendanceSnapshots: true } },
        subjects: {
          where: { userId: auth.user.id },
          orderBy: { code: 'asc' },
          include: {
            grades: { where: { userId: auth.user.id }, orderBy: { observedAt: 'desc' }, take: 1 },
            attendanceSnapshots: { where: { userId: auth.user.id }, orderBy: { observedAt: 'desc' }, take: 1 },
          },
        },
      },
    });
    await setCachedAcademicTerms(auth.user.id, terms);
    return jsonNoStore({ terms });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}

const termSchema = z.object({
  label: z.string().trim().min(1).max(80).refine(value => ![...value].some(character => { const code = character.charCodeAt(0); return code < 32 || code === 127; })),
  academicYear: z.number().int().min(2000).max(2100),
  semesterNumber: z.number().int().min(1).max(12),
}).strict();

export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'academic-terms:write', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;

  const boundedBody = await readJsonBounded(request, 32_000);
  if (!boundedBody.ok) {
    return jsonNoStore(
      { error: boundedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      boundedBody.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const body: unknown = boundedBody.value;
  const parsed = termSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: 'INVALID_TERM' }, 400);

  try {
    const term = await asStudent(auth.user.id, tx => createWithinUserQuota(tx, {
      lockKey: `academic-terms:${auth.user.id}`,
      count: () => tx.academicTerm.count({ where: { userId: auth.user.id } }),
      limit: 30,
      create: () => tx.academicTerm.create({ data: { ...parsed.data, userId: auth.user.id } }),
    }));
    if (!term) return jsonNoStore({ error: 'TERM_LIMIT_REACHED' }, 429);
    await forgetUserAcademics(auth.user.id);
    return jsonNoStore({ term }, 201);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return jsonNoStore({ error: 'TERM_ALREADY_EXISTS' }, 409);
    }
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}
