import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus, ResourceType } from '@prisma/client';
import { z } from 'zod';
import { isModerator, requireAppUser } from '@/lib/auth/current-user';
import { withIdempotency } from '@/lib/http/idempotency';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';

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
  if (!(await allowAsync('resources:get', request, 90, 60_000))) return json({ error: 'RATE_LIMITED' }, 429);
  const appUser = await requireAppUser();
  if (!appUser.ok) return json({ error: appUser.code }, appUser.status);
  const canModerate = isModerator(appUser.user);
  const isAdmin = appUser.user.role === 'ADMIN';

  const pageParam = Number(request.nextUrl.searchParams.get('page'));
  const limitParam = Number(request.nextUrl.searchParams.get('limit'));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const limit = Number.isInteger(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 200;

  try {
    const submissions = await prisma.resourceSubmission.findMany({
      where: canModerate ? {} : { OR: [
        { resources: { some: { status: ResourceStatus.APPROVED } } },
        { uploaderId: appUser.user.id },
      ] },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        uploader: { select: { name: true } },
        resources: {
          where: canModerate ? {} : { OR: [
            { status: ResourceStatus.APPROVED },
            { status: ResourceStatus.PENDING, uploaderId: appUser.user.id },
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

    const pendingReports = canModerate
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
    const contributors = top.map(t => ({
      name: names.find(n => n.id === t.uploaderId)?.name || 'JIIT student',
      approved: t._count._all,
      you: t.uploaderId === appUser.user.id,
    }));

    const safeSubmissions = submissions.map(group => ({ ...group, resources: group.resources.map(({ storageKey, ...resource }) => ({ ...resource, reviewUrl: isAdmin && storageKey ? 'https://drive.google.com/file/d/' + encodeURIComponent(storageKey) + '/view' : null })) }));
    return json({ submissions: safeSubmissions, isAdmin: canModerate, pendingReports, contributors, myApproved: mine, pagination: { page, limit } });
  } catch {
    return json({ error: 'RESOURCES_UNAVAILABLE' }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  if (!(await allowAsync('resources:post', request, 15, 60_000))) return json({ error: 'RATE_LIMITED' }, 429);
  const appUser = await requireAppUser();
  if (!appUser.ok) return json({ error: appUser.code }, appUser.status);

  return withIdempotency(request, appUser.user.id, async () => {
    const bounded = await readJsonBounded(request, 128_000);
    if (!bounded.ok) return json({ error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' }, bounded.reason === 'TOO_LARGE' ? 413 : 400);
    const parsed = submissionSchema.safeParse(bounded.value);
    if (!parsed.success) return json({ error: 'INVALID_SUBMISSION', details: parsed.error.flatten() }, 400);

    try {
      const submission = await prisma.$transaction(async tx => {
        const group = await tx.resourceSubmission.create({
          data: {
            uploaderId: appUser.user.id,
            subjectName: parsed.data.subjectName,
            semester: parsed.data.semester,
            category: parsed.data.category,
          },
        });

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

        return tx.resourceSubmission.findUnique({
          where: { id: group.id },
          include: { resources: true, uploader: { select: { name: true } } },
        });
      });

      if (!submission) return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
      return json({ submission, message: 'Google Drive links submitted for admin review.' }, 201);
    } catch {
      return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
    }
  });
}
