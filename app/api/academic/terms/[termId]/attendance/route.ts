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

export async function GET(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('attendance:get', request, 120, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);

  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;

  try {
    const term = await prisma.academicTerm.findFirst({ where: { id: termId, userId: auth.user.id }, select: { id: true } });
    if (!term) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    const snapshots = await prisma.attendanceSnapshot.findMany({
      where: { userId: auth.user.id, termId },
      orderBy: { observedAt: 'desc' },
      include: { subject: { select: { id: true, code: true, name: true, credits: true } } },
    });
    return jsonNoStore({ snapshots });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}

const attendanceSchema = z.object({
  studentSubjectId: z.string().min(1).max(100),
  classesHeld: z.number().int().min(0).max(100000),
  classesAttended: z.number().int().min(0).max(100000),
  targetPercent: z.number().min(0).max(100).default(75),
}).strict().superRefine((value, context) => {
  if (value.classesAttended > value.classesHeld) {
    context.addIssue({ code: 'custom', path: ['classesAttended'], message: 'Attended classes cannot exceed classes held.' });
  }
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('attendance:write', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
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
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: 'INVALID_ATTENDANCE' }, 400);

  try {
    const result = await prisma.$transaction(async tx => {
      const term = await tx.academicTerm.findFirst({
        where: { id: termId, userId: auth.user.id },
        select: { id: true },
      });
      if (!term) return { kind: 'missing-term' as const };
      const subject = await tx.studentSubject.findFirst({
        where: { id: parsed.data.studentSubjectId, userId: auth.user.id, termId },
        select: { id: true },
      });
      if (!subject) return { kind: 'missing-subject' as const };
      const snapshot = await createWithinUserQuota(tx, {
        lockKey: `attendance-history:${auth.user.id}:${termId}`,
        count: () => tx.attendanceSnapshot.count({ where: { userId: auth.user.id, termId } }),
        limit: 1000,
        create: () => tx.attendanceSnapshot.create({
          data: {
            userId: auth.user.id,
            termId,
            studentSubjectId: subject.id,
            classesHeld: parsed.data.classesHeld,
            classesAttended: parsed.data.classesAttended,
            targetPercent: parsed.data.targetPercent,
            source: 'MANUAL',
            sourceLabel: 'Student-entered value',
            observedAt: new Date(),
          },
          include: { subject: { select: { id: true, code: true, name: true, credits: true } } },
        }),
      });
      return snapshot ? { kind: 'created' as const, snapshot } : { kind: 'limited' as const };
    });
    if (result.kind === 'missing-term') return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);
    if (result.kind === 'missing-subject') return jsonNoStore({ error: 'SUBJECT_NOT_FOUND' }, 404);
    if (result.kind === 'limited') return jsonNoStore({ error: 'ATTENDANCE_HISTORY_LIMIT_REACHED' }, 429);
    return jsonNoStore({ snapshot: result.snapshot }, 201);
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}


const attendanceDeleteSchema = z.object({
  snapshotId: z.string().min(1).max(100),
}).strict();

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  if (!(await allowAsync('attendance:delete', request, 20, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  const auth = await requireAppUser();
  if (!auth.ok) return jsonNoStore({ error: auth.code }, auth.status);
  const { termId } = await params;

  const boundedBody = await readJsonBounded(request, 16_000);
  if (!boundedBody.ok) {
    return jsonNoStore(
      { error: boundedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      boundedBody.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const parsed = attendanceDeleteSchema.safeParse(boundedBody.value);
  if (!parsed.success) return jsonNoStore({ error: 'INVALID_ATTENDANCE' }, 400);

  try {
    const term = await prisma.academicTerm.findFirst({
      where: { id: termId, userId: auth.user.id },
      select: { id: true },
    });
    if (!term) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);

    const result = await prisma.attendanceSnapshot.deleteMany({
      where: { id: parsed.data.snapshotId, userId: auth.user.id, termId },
    });
    if (!result.count) return jsonNoStore({ error: 'SNAPSHOT_NOT_FOUND' }, 404);
    return jsonNoStore({ deleted: true });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}
