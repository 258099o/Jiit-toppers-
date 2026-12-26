import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAppUser } from '@/lib/auth/current-user';
import { prisma } from '@/lib/prisma';
import { createWithinUserQuota } from '@/lib/academic/create-within-user-quota.mjs';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

async function ownedTerm(userId: string, termId: string) {
  return prisma.academicTerm.findFirst({ where: { id: termId, userId }, select: { id: true } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('academic-subjects:get', request, 120, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;

  try {
    if (!await ownedTerm(auth.user.id, termId)) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    const subjects = await prisma.studentSubject.findMany({
      where: { userId: auth.user.id, termId },
      orderBy: { code: 'asc' },
      include: {
        grades: { where: { userId: auth.user.id }, orderBy: { observedAt: 'desc' }, take: 1 },
        attendanceSnapshots: { where: { userId: auth.user.id }, orderBy: { observedAt: 'desc' }, take: 1 },
      },
    });
    return jsonNoStore({ subjects });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}

const subjectSchema = z.object({
  code: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/),
  name: z.string().trim().min(1).max(120).refine(value => ![...value].some(character => { const code = character.charCodeAt(0); return code < 32 || code === 127; })),
  credits: z.number().min(0.1).max(30).refine(value => Math.abs(value * 10 - Math.round(value * 10)) < 1e-8),
}).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('academic-subjects:write', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;

  const boundedBody = await readJsonBounded(request, 32_000);
  if (!boundedBody.ok) {
    return jsonNoStore(
      { error: boundedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      boundedBody.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const body: unknown = boundedBody.value;
  const parsed = subjectSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: 'INVALID_SUBJECT' }, 400);

  try {
    const subject = await prisma.$transaction(async tx => {
      const term = await tx.academicTerm.findFirst({ where: { id: termId, userId: auth.user.id }, select: { id: true } });
      if (!term) return { kind: 'missing' as const };
      const created = await createWithinUserQuota(tx, {
        lockKey: `academic-subjects:${auth.user.id}:${termId}`,
        count: () => tx.studentSubject.count({ where: { userId: auth.user.id, termId } }),
        limit: 50,
        create: () => tx.studentSubject.create({
          data: {
            userId: auth.user.id,
            termId,
            code: parsed.data.code.toUpperCase(),
            name: parsed.data.name,
            credits: parsed.data.credits,
          },
        }),
      });
      return created ? { kind: 'created' as const, subject: created } : { kind: 'limited' as const };
    });
    if (subject.kind === 'missing') return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    if (subject.kind === 'limited') return jsonNoStore({ error: 'SUBJECT_LIMIT_REACHED' }, 429);
    return jsonNoStore({ subject: subject.subject }, 201);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return jsonNoStore({ error: 'SUBJECT_ALREADY_EXISTS' }, 409);
    }
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}

const subjectUpdateSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  credits: z.number().min(0.1).max(30).refine(value => Math.abs(value * 10 - Math.round(value * 10)) < 1e-8),
}).strict();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('academic-subjects:update', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;

  const boundedBody = await readJsonBounded(request, 32_000);
  if (!boundedBody.ok) {
    return jsonNoStore(
      { error: boundedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      boundedBody.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const body: unknown = boundedBody.value;
  const parsed = subjectUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: 'INVALID_SUBJECT' }, 400);

  try {
    if (!await ownedTerm(auth.user.id, termId)) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    const existing = await prisma.studentSubject.findFirst({
      where: { id: parsed.data.id, userId: auth.user.id, termId },
      select: { id: true },
    });
    if (!existing) return jsonNoStore({ error: 'SUBJECT_NOT_FOUND' }, 404);
    const subject = await prisma.studentSubject.update({
      where: { id: existing.id, userId: auth.user.id, termId },
      data: { name: parsed.data.name, credits: parsed.data.credits },
    });
    return jsonNoStore({ subject });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}


export async function DELETE(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('academic-subjects:delete', request, 20, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;
  const subjectId = request.nextUrl.searchParams.get('subjectId')?.trim();
  if (!subjectId || subjectId.length > 100) return jsonNoStore({ error: 'INVALID_SUBJECT' }, 400);

  try {
    if (!await ownedTerm(auth.user.id, termId)) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    const subject = await prisma.studentSubject.findFirst({
      where: { id: subjectId, userId: auth.user.id, termId },
      select: { id: true, code: true },
    });
    if (!subject) return jsonNoStore({ error: 'SUBJECT_NOT_FOUND' }, 404);

    // The schema's cascading relations remove this subject's private grades and attendance snapshots.
    await prisma.studentSubject.delete({
      where: { id: subject.id, userId: auth.user.id, termId },
    });
    return jsonNoStore({ deleted: true, subjectCode: subject.code });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}
