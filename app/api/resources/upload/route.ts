import { allowAsync } from '@/lib/server/ip-throttle';
import { NextResponse, type NextRequest } from 'next/server';
import { ResourceType, ResourceStatus } from '@prisma/client';
import { z } from 'zod';
import { requireAppUser } from '@/lib/auth/current-user';
import { prisma } from '@/lib/prisma';
import { beginDriveUpload, resourceMime, MAX_RESOURCE_BYTES } from '@/lib/drive-upload';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const schema = z.object({
  semester: z.number().int().min(1).max(8),
  subjectName: z.string().trim().min(1).max(100),
  category: z.nativeEnum(ResourceType).refine(v => v !== ResourceType.VIDEO),
  name: z.string().trim().min(1).max(180).refine(v => !/[\\/\x00-\x1f]/.test(v)),
  size: z.number().int().min(1).max(MAX_RESOURCE_BYTES),
}).strict();
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  if (!(await allowAsync('resources:upload:init', request, 15, 60000))) return json({ error: 'RATE_LIMITED' }, 429);
  const user = await requireAppUser();
  if (!user.ok) return json({ error: user.code }, user.status);
  const bounded = await readJsonBounded(request, 8192);
  if (!bounded.ok) return json({ error: 'INVALID_UPLOAD' }, 400);
  const parsed = schema.safeParse(bounded.value);
  if (!parsed.success) return json({ error: 'INVALID_UPLOAD' }, 400);
  const { name, size, semester, subjectName, category } = parsed.data;
  const mime = resourceMime(name);
  if (!mime) return json({ error: 'UNSUPPORTED_FILE_TYPE' }, 400);
  try {
    const count = await prisma.resource.count({ where: { uploaderId: user.user.id, status: ResourceStatus.PENDING } });
    if (count >= 30) return json({ error: 'PENDING_LIMIT_REACHED' }, 429);
    const session = await beginDriveUpload(name, mime, size);
    const resource = await prisma.$transaction(async tx => {
      const group = await tx.resourceSubmission.create({ data: { uploaderId: user.user.id, semester, subjectName, category } });
      return tx.resource.create({ data: {
        title: name, originalName: name, mimeType: mime, sizeBytes: BigInt(size),
        storageKey: session.id, type: category, status: ResourceStatus.PENDING,
        submissionId: group.id, uploaderId: user.user.id,
      }, select: { id: true } });
    });
    return json({ id: resource.id, url: session.url, mime }, 201);
  } catch {
    return json({ error: 'DRIVE_UPLOAD_UNAVAILABLE' }, 503);
  }
}
