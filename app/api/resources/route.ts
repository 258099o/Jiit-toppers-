import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus, ResourceType } from '@prisma/client';
import { z } from 'zod';
import { requireAppUser } from '@/lib/auth/current-user';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const allowedExtensions = /\.(pdf|doc|docx|ppt|pptx)$/i;

const submissionSchema = z.object({
  semester: z.number().int().min(1).max(8),
  subjectName: z.string().trim().min(1).max(100),
  category: z.nativeEnum(ResourceType).refine(category => category !== ResourceType.VIDEO, 'Video resources are not supported.'),
  files: z.array(z.object({
    storageKey: z.string().min(10).max(500),
    originalName: z.string().trim().min(1).max(255).refine(name => allowedExtensions.test(name)),
    mimeType: z.string().min(1).max(150),
    sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES),
    checksum: z.string().regex(/^[a-f0-9]{64}$/i),
  }).strict()).min(1).max(30),
}).strict();

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function GET() {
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
            id: true, title: true, originalName: true, mimeType: true, sizeBytes: true,
            status: true, duplicateFlag: true, rejectionNote: true, createdAt: true,
            storageKey: true,
            reports: isAdmin ? { where: { resolvedAt: null }, include: { reporter: { select: { name: true } } } } : false,
          },
        },
      },
    });

    const pendingReports = isAdmin
      ? await prisma.resourceReport.count({ where: { resolvedAt: null } })
      : 0;

    const safeSubmissions = submissions.map(submission => ({
      ...submission,
      resources: submission.resources.map(resource => ({ ...resource, sizeBytes: resource.sizeBytes?.toString() ?? null })),
    }));
    return json({ submissions: safeSubmissions, isAdmin, pendingReports });
  } catch {
    return json({ error: 'RESOURCES_UNAVAILABLE' }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const appUser = await requireAppUser();
  if (!appUser.ok) return json({ error: appUser.code }, appUser.status);

  const supabase = await createClient();
  if (!supabase) return json({ error: 'STORAGE_NOT_CONFIGURED' }, 503);
  const { data: authData } = await supabase.auth.getUser();
  const authId = authData.user?.id;
  if (!authId) return json({ error: 'AUTH_REQUIRED' }, 401);

  const bounded = await readJsonBounded(request, 128_000);
  if (!bounded.ok) return json({ error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' }, bounded.reason === 'TOO_LARGE' ? 413 : 400);
  const parsed = submissionSchema.safeParse(bounded.value);
  if (!parsed.success) return json({ error: 'INVALID_SUBMISSION', details: parsed.error.flatten() }, 400);

  const files = parsed.data.files;
  if (files.some(file => !file.storageKey.startsWith(`${authId}/`) || file.storageKey.includes('..'))) {
    return json({ error: 'INVALID_STORAGE_KEY' }, 400);
  }
  const uploaded = await supabase.storage.from('academic-resources').list(authId, { limit: 1000 });
  if (uploaded.error) return json({ error: 'STORAGE_VERIFICATION_FAILED' }, 503);
  const uploadedNames = new Set((uploaded.data || []).map(item => `${authId}/${item.name}`));
  if (files.some(file => !uploadedNames.has(file.storageKey))) return json({ error: 'FILE_NOT_FOUND_IN_STORAGE' }, 400);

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

      for (const file of files) {
        const duplicate = await tx.resource.findFirst({
          where: { checksum: file.checksum },
          select: { id: true },
        });
        const title = file.originalName.replace(/\.[^.]+$/, '').slice(0, 180);
        await tx.resource.create({
          data: {
            title,
            type: parsed.data.category,
            status: ResourceStatus.PENDING,
            submissionId: group.id,
            uploaderId: appUser.user.id,
            originalName: file.originalName,
            mimeType: file.mimeType,
            sizeBytes: BigInt(file.sizeBytes),
            storageKey: file.storageKey,
            checksum: file.checksum.toLowerCase(),
            duplicateFlag: Boolean(duplicate),
          },
        });
      }

      return tx.resourceSubmission.findUnique({
        where: { id: group.id },
        include: { resources: true, uploader: { select: { name: true } } },
      });
    });

    if (!submission) return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
    return json({ submission: { ...submission, resources: submission.resources.map(resource => ({ ...resource, sizeBytes: resource.sizeBytes?.toString() ?? null })) }, message: 'Files submitted for admin review.' }, 201);
  } catch {
    return json({ error: 'RESOURCE_SUBMISSION_FAILED' }, 503);
  }
}
