import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus, ResourceType } from '@prisma/client';
import { z } from 'zod';
import { isModerator, isTrustedContributor } from '@/lib/auth/current-user';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { prisma } from '@/lib/prisma';
import { parseResourcesPagination } from '@/lib/resources/pagination.mjs';
import { hashResourceSubmission, isGoogleDriveUrl, isPrismaUniqueConstraintError, isValidIdempotencyKey } from '@/lib/resources/submission.mjs';
import { guard } from '@/lib/http/api';
import { tooManyRequests } from '@/lib/server/ip-throttle';
import { clearVaultIndex } from '@/lib/server/vault-index';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
  const appUser = await guard(request, { rateLimit: { scope: 'resources:get', max: 90, windowMs: 60_000 } });
  if (!appUser.ok) return appUser.response;
  const canModerate = isModerator(appUser.user);
  const isAdmin = appUser.user.role === 'ADMIN';

  const { page, limit, skip } = parseResourcesPagination(request.nextUrl.searchParams);

  try {
    // Fetch one extra row to expose hasMore without an expensive COUNT(*) query.
    const fetchedSubmissions = await prisma.resourceSubmission.findMany({
      where: canModerate ? {} : { OR: [
        { resources: { some: { status: ResourceStatus.APPROVED } } },
        { uploaderId: appUser.user.id },
      ] },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit + 1,
      include: {
        uploader: { select: { name: true } },
        resources: {
          where: canModerate ? {} : { OR: [
            { status: ResourceStatus.APPROVED },
            { status: { in: [ResourceStatus.PENDING, ResourceStatus.REJECTED] }, uploaderId: appUser.user.id },
          ] },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true, title: true, originalName: true, sourceUrl: true, storageKey: isAdmin,
            status: true, duplicateFlag: true, rejectionNote: true, createdAt: true,
            reports: canModerate ? { where: { resolvedAt: null }, include: { reporter: { select: { name: true } } } } : false,
          },
        },
      },
    });

    const hasMore = fetchedSubmissions.length > limit;
    const submissions = hasMore ? fetchedSubmissions.slice(0, limit) : fetchedSubmissions;

    const pendingReports = canModerate
      ? await prisma.resourceReport.count({ where: { resolvedAt: null } })
      : 0;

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
    const names = await prisma.user.findMany({
      where: { id: { in: top.map(t => t.uploaderId as string) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(names.map(user => [user.id, user.name]));
    const contributors = top.map(t => ({
      name: nameById.get(t.uploaderId as string) || 'JIIT student',
      approved: t._count._all,
      you: t.uploaderId === appUser.user.id,
    }));

    const safeSubmissions = submissions.map(group => ({ ...group, resources: group.resources.map(({ storageKey, ...resource }) => ({ ...resource, reviewUrl: isAdmin && storageKey ? 'https://drive.google.com/file/d/' + encodeURIComponent(storageKey) + '/view' : null })) }));
    return json({ submissions: safeSubmissions, isAdmin: canModerate, pendingReports, contributors, myApproved: mine, pagination: { page, limit, hasMore } });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' && /^P\d{4}$/.test(error.code) ? error.code : 'UNKNOWN';
    console.error('[resources:get] Database or serialization failure', { code });
    return json({ error: 'RESOURCES_UNAVAILABLE' }, 503);
  }
}

export async function POST(request: NextRequest) {
  const appUser = await guard(request, { mutate: true, rateLimit: { scope: 'resources:post', max: 15, windowMs: 60_000 } });
  if (!appUser.ok) return appUser.response;

  const bounded = await readJsonBounded(request, 128_000);
  if (!bounded.ok) return json(
    { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
    bounded.reason === 'TOO_LARGE' ? 413 : 400,
  );
  const parsed = submissionSchema.safeParse(bounded.value);
  if (!parsed.success) return json({ error: 'INVALID_SUBMISSION', details: parsed.error.flatten() }, 400);

  const idempotencyKey = request.headers.get('idempotency-key')?.trim() ?? '';
  if (!isValidIdempotencyKey(idempotencyKey, 80)) return json({ error: 'IDEMPOTENCY_KEY_REQUIRED' }, 400);
  const requestHash = hashResourceSubmission(parsed.data);
  const listed = isTrustedContributor(appUser.user);

  try {
    const result = await prisma.$transaction(async tx => {
      // Serialize retries and quota checks for this account before reading or writing.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`resource-submission-quota:${appUser.user.id}`}, 0)) IS NOT NULL AS locked`;

      const existing = await tx.resourceSubmission.findUnique({
        where: { uploaderId_idempotencyKey: { uploaderId: appUser.user.id, idempotencyKey } },
        include: { resources: true, uploader: { select: { name: true } } },
      });
      if (existing) {
        if (existing.requestHash !== requestHash) return { kind: 'conflict' as const };
        return { kind: 'replay' as const, submission: existing };
      }

      const since = new Date(Date.now() - 15 * 60_000);
      const recent = await tx.resourceSubmission.count({
        where: { uploaderId: appUser.user.id, createdAt: { gte: since } },
      });
      if (recent >= 5) return { kind: 'limited' as const };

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
      await tx.resource.createMany({
        data: parsed.data.links.map(link => ({
          title: link.title,
          type: parsed.data.category,
          status: listed ? ResourceStatus.APPROVED : ResourceStatus.PENDING,
          ...(listed && { reviewerId: appUser.user.id, reviewedAt: new Date() }),
          submissionId: group.id,
          uploaderId: appUser.user.id,
          sourceUrl: link.url,
        })),
      });
      const submission = await tx.resourceSubmission.findUnique({
        where: { id: group.id },
        include: { resources: true, uploader: { select: { name: true } } },
      });
      if (!submission) throw new Error('Created resource submission could not be read back');
      return { kind: 'created' as const, submission };
    });

    if (result.kind === 'conflict') return json({ error: 'IDEMPOTENCY_KEY_REUSED' }, 409);
    if (result.kind === 'limited') return tooManyRequests(15 * 60, { message: 'You have submitted several groups just now. Please wait up to 15 minutes before submitting more.' });
    if (result.kind === 'replay') return json({ submission: result.submission, listed, message: 'This submission was already received.' }, 200);
    if (listed) clearVaultIndex();
    return json({ submission: result.submission, listed }, 201);
  } catch (error) {
    // A concurrent retry may still hit the database unique index (for example,
    // during rolling deployments where an older worker does not take our lock).
    // Resolve it as a replay when the stored fingerprint matches; never turn a
    // duplicate retry into an opaque 503 or accept a changed payload.
    if (isPrismaUniqueConstraintError(error)) {
      try {
        const existing = await prisma.resourceSubmission.findUnique({
          where: { uploaderId_idempotencyKey: { uploaderId: appUser.user.id, idempotencyKey } },
          include: { resources: true, uploader: { select: { name: true } } },
        });
        if (existing) {
          if (existing.requestHash !== requestHash) return json({ error: 'IDEMPOTENCY_KEY_REUSED' }, 409);
          return json({ submission: existing, message: 'This submission was already received.' }, 200);
        }
      } catch {
        // Fall through to the generic unavailable response.
      }
    }
    return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
  }
}
