import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus, ResourceType } from '@prisma/client';
import { z } from 'zod';
import { requireAppUser } from '@/lib/auth/current-user';
import { prisma } from '@/lib/prisma';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { logEvent } from '@/lib/server/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isGoogleDriveUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['drive.google.com', 'docs.google.com'].includes(url.hostname.toLowerCase())
      && !url.username && !url.password && (!url.port || url.port === '443');
  } catch {
    return false;
  }
}

const submissionSchema = z.object({
  semester: z.number().int().min(1).max(8),
  subjectName: z.string().trim().min(1).max(100),
  category: z.nativeEnum(ResourceType).refine(category => category !== ResourceType.VIDEO, 'Video resources are not supported.'),
  links: z.array(z.object({
    title: z.string().trim().min(1).max(180),
    url: z.string().trim().url().max(2048).refine(isGoogleDriveUrl, 'Use a valid HTTPS Google Drive or Google Docs link.'),
  }).strict()).min(1).max(30),
}).strict();

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id')?.slice(0, 80) ?? crypto.randomUUID();
  const appUser = await requireAppUser();
  if (!appUser.ok) return json({ error: appUser.code }, appUser.status);
  const isAdmin = appUser.user.role === 'ADMIN';

  try {
    const submissions = await prisma.resourceSubmission.findMany({
      where: isAdmin ? {} : { OR: [
        { resources: { some: { status: ResourceStatus.APPROVED } } },
        { uploaderId: appUser.user.id },
      ] },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        uploader: { select: { name: true } },
        resources: {
          where: isAdmin ? {} : { OR: [
            { status: ResourceStatus.APPROVED },
            { status: ResourceStatus.PENDING, uploaderId: appUser.user.id },
          ] },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true, title: true, originalName: true, sourceUrl: true,
            status: true, duplicateFlag: true, rejectionNote: true, createdAt: true,
            reports: isAdmin ? { where: { resolvedAt: null }, include: { reporter: { select: { name: true } } } } : false,
          },
        },
      },
    });

    const pendingReports = isAdmin
      ? await prisma.resourceReport.count({ where: { resolvedAt: null } })
      : 0;

    // Credit: who has shared the most approved material, and how much you have.
    const [top, mine] = await Promise.all([
      prisma.resource.groupBy({
        by: ['uploaderId'],
        where: { status: ResourceStatus.APPROVED, uploaderId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { uploaderId: 'desc' } },
        take: 10,
      }),
      prisma.resource.count({ where: { status: ResourceStatus.APPROVED, uploaderId: appUser.user.id } }),
    ]);
    const names = await prisma.user.findMany({ where: { id: { in: top.map(t => t.uploaderId as string) } }, select: { id: true, name: true } });
    const nameById = new Map(names.map(user => [user.id, user.name]));
    const contributors = top.map(t => ({
      name: nameById.get(t.uploaderId as string) || 'JIIT student',
      approved: t._count._all,
      you: t.uploaderId === appUser.user.id,
    }));

    return json({ submissions, isAdmin, pendingReports, contributors, myApproved: mine });
  } catch (error) {
    logEvent('error', 'resources.list.failed', { requestId, errorName: error instanceof Error ? error.name : 'UnknownError' });
    return json({ error: 'RESOURCES_UNAVAILABLE' }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const appUser = await requireAppUser();
  if (!appUser.ok) return json({ error: appUser.code }, appUser.status);

  const bounded = await readJsonBounded(request, 128_000);
  if (!bounded.ok) return json({ error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' }, bounded.reason === 'TOO_LARGE' ? 413 : 400);
  const parsed = submissionSchema.safeParse(bounded.value);
  if (!parsed.success) return json({ error: 'INVALID_SUBMISSION', details: parsed.error.flatten() }, 400);
  const idempotencyKey = request.headers.get('idempotency-key')?.trim() ?? '';
  if (!/^[A-Za-z0-9._:-]{8,80}$/.test(idempotencyKey)) return json({ error: 'IDEMPOTENCY_KEY_REQUIRED' }, 400);
  const requestHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');

  try {
    // Serialize by account + idempotency key. The key and payload hash make
    // network retries safe while rejecting accidental key reuse for new data.
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`resource-submission:${appUser.user.id}:${idempotencyKey}`}, 0))`;

      const existing = await tx.resourceSubmission.findUnique({
        where: { uploaderId_idempotencyKey: { uploaderId: appUser.user.id, idempotencyKey } },
        include: { resources: true, uploader: { select: { name: true } } },
      });
      if (existing) {
        return { kind: existing.requestHash === requestHash ? 'replayed' as const : 'conflict' as const, submission: existing };
      }

      const since = new Date(Date.now() - 15 * 60_000);
      const recent = await tx.resourceSubmission.count({
        where: { uploaderId: appUser.user.id, createdAt: { gte: since } },
      });
      if (recent >= 5) return { kind: 'limited' as const, submission: null };

      const group = await tx.resourceSubmission.create({
        data: {
          uploaderId: appUser.user.id,
          subjectName: parsed.data.subjectName,
          semester: parsed.data.semester,
          category: parsed.data.category,
          idempotencyKey,
          requestHash,
        },
      });

      // One bulk insert replaces up to 30 sequential INSERTs in the transaction.
      await tx.resource.createMany({
        data: parsed.data.links.map(link => ({
          title: link.title,
          type: parsed.data.category,
          status: ResourceStatus.PENDING,
          submissionId: group.id,
          uploaderId: appUser.user.id,
          sourceUrl: link.url,
        })),
      });

      const submission = await tx.resourceSubmission.findUnique({
        where: { id: group.id },
        include: { resources: true, uploader: { select: { name: true } } },
      });
      return { kind: 'created' as const, submission };
    });

    if (result.kind === 'conflict') return json({ error: 'IDEMPOTENCY_KEY_REUSED' }, 409);
    if (result.kind === 'limited') return json({ error: 'RATE_LIMITED', message: 'Please wait before submitting more resource groups.' }, 429);
    const submission = result.submission;
    if (!submission) return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
    return json({ submission, message: 'Google Drive links submitted for admin review.' }, result.kind === 'replayed' ? 200 : 201);
  } catch (error) {
    const requestId = request.headers.get('x-request-id')?.slice(0, 80) ?? crypto.randomUUID();
    logEvent('error', 'resources.submit.failed', { requestId, errorName: error instanceof Error ? error.name : 'UnknownError' });
    return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
  }
}
