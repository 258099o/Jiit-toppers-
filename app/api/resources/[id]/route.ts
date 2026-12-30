import { NextResponse, type NextRequest } from 'next/server';
import { ResourceStatus } from '@prisma/client';
import { z } from 'zod';
import { isModerator } from '@/lib/auth/current-user';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { prisma } from '@/lib/prisma';
import { verifyDriveUpload, deleteDriveUpload } from '@/lib/drive-upload';
import { guard } from '@/lib/http/api';

import { audit } from '@/lib/server/notify';
import { clearVaultIndex } from '@/lib/server/vault-index';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

const actionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REMOVE', 'UPDATE_TITLE', 'RESOLVE_REPORT']),
  rejectionNote: z.string().trim().max(300).optional(),
  title: z.string().trim().min(1).max(180).optional(),
  reportId: z.string().optional(),
  sourceUrl: z.string().url().max(2048).optional(),
}).strict();

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const appUser = await guard(request, { mutate: true, rateLimit: { scope: 'resources:moderate', max: 40, windowMs: 60_000 } });
  if (!appUser.ok) return appUser.response;
  if (!isModerator(appUser.user)) return json({ error: 'MODERATOR_OR_ADMIN_ONLY' }, 403);

  const { id } = await context.params;
  const bounded = await readJsonBounded(request, 16_000);
  if (!bounded.ok) {
    return json(
      { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
      bounded.reason === 'TOO_LARGE' ? 413 : 400,
    );
  }
  const parsed = actionSchema.safeParse(bounded.value);
  if (!parsed.success) return json({ error: 'INVALID_ADMIN_ACTION' }, 400);

  try {
    if (parsed.data.action === 'RESOLVE_REPORT') {
      if (!parsed.data.reportId) return json({ error: 'REPORT_ID_REQUIRED' }, 400);
      const report = await prisma.resourceReport.updateMany({
        where: { id: parsed.data.reportId, resourceId: id, resolvedAt: null },
        data: { resolvedAt: new Date(), reviewedById: appUser.user.id },
      });
      if (report.count === 0) return json({ error: 'REPORT_NOT_FOUND' }, 404);
      await audit(appUser.user.id, 'RESOURCE_REPORT_RESOLVED', 'Resource', id, { reportId: parsed.data.reportId });
      return json({ resolved: true });
    }

    if (parsed.data.action === 'UPDATE_TITLE') {
      if (!parsed.data.title) return json({ error: 'TITLE_REQUIRED' }, 400);
      const updated = await prisma.resource.update({ where: { id }, data: { title: parsed.data.title } });
      clearVaultIndex();
      await audit(appUser.user.id, 'RESOURCE_RENAMED', 'Resource', id);
      return json({ resource: { id: updated.id, title: updated.title } });
    }

    const status = parsed.data.action === 'APPROVE'
      ? ResourceStatus.APPROVED
      : parsed.data.action === 'REJECT'
        ? ResourceStatus.REJECTED
        : ResourceStatus.REMOVED;

    const existing = await prisma.resource.findUnique({ where: { id } });
    if (!existing) return json({ error: 'RESOURCE_NOT_FOUND' }, 404);
    if (existing.storageKey && appUser.user.role !== 'ADMIN') return json({ error: 'ADMIN_ONLY' }, 403);
    let sourceUrl = existing.sourceUrl;
    if (status === ResourceStatus.APPROVED && existing.storageKey) {
      if (!existing.sizeBytes || !existing.mimeType || !await verifyDriveUpload(existing.storageKey, existing.sizeBytes, existing.mimeType)) return json({ error: 'UPLOAD_NOT_VERIFIED' }, 409);
      if (!parsed.data.sourceUrl) return json({ error: 'APPROVED_DRIVE_LINK_REQUIRED' }, 400);
      const url = new URL(parsed.data.sourceUrl);
      if (url.protocol !== 'https:' || !['drive.google.com', 'docs.google.com'].includes(url.hostname) || url.username || url.password || (url.port && url.port !== '443')) return json({ error: 'INVALID_DRIVE_LINK' }, 400);
      sourceUrl = url.href;
    }
    const resource = await prisma.resource.update({
      where: { id },
      data: {
        sourceUrl,
        status,
        reviewerId: appUser.user.id,
        reviewedAt: new Date(),
        rejectionNote: parsed.data.action === 'REJECT' ? (parsed.data.rejectionNote || 'Not approved by admin.') : null,
      },
      select: { id: true, status: true, title: true, rejectionNote: true },
    });
    clearVaultIndex();
    await audit(appUser.user.id, `RESOURCE_${status}`, 'Resource', id);
    return json({ resource });
  } catch {
    return json({ error: 'RESOURCE_UPDATE_FAILED' }, 503);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const appUser = await guard(request, { mutate: true, rateLimit: { scope: 'resources:delete', max: 20, windowMs: 60_000 } });
  if (!appUser.ok) return appUser.response;
  const { id } = await context.params;

  try {
    const resource = await prisma.resource.findUnique({ where: { id }, select: { uploaderId: true, status: true, storageKey: true } });
    if (!resource) return json({ error: 'RESOURCE_NOT_FOUND' }, 404);
    if (!isModerator(appUser.user) && (resource.uploaderId !== appUser.user.id || resource.status !== ResourceStatus.PENDING)) {
      return json({ error: 'PENDING_OWN_SUBMISSION_ONLY' }, 403);
    }
    if (resource.storageKey && appUser.user.role !== 'ADMIN' && (resource.uploaderId !== appUser.user.id || resource.status !== ResourceStatus.PENDING)) return json({ error: 'ADMIN_ONLY' }, 403);
    if (resource.storageKey && resource.status === ResourceStatus.PENDING) await deleteDriveUpload(resource.storageKey);
    await prisma.resource.delete({ where: { id } });
    clearVaultIndex();
    if (resource.uploaderId !== appUser.user.id) await audit(appUser.user.id, 'RESOURCE_DELETED', 'Resource', id);
    return json({ deleted: true });
  } catch {
    return json({ error: 'RESOURCE_DELETE_FAILED' }, 503);
  }
}
