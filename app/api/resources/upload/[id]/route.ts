import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyDriveUpload } from '@/lib/drive-upload';
import { guard } from '@/lib/http/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await guard(request, { mutate: true, rateLimit: { scope: 'resources:upload:verify', max: 15, windowMs: 60_000 } });
  if (!user.ok) return user.response;
  const { id } = await context.params;
  try {
    const resource = await prisma.resource.findFirst({ where: { id, uploaderId: user.user.id, status: 'PENDING' } });
    if (!resource?.storageKey || !resource.sizeBytes || !resource.mimeType) return json({ error: 'UPLOAD_NOT_FOUND' }, 404);
    if (!await verifyDriveUpload(resource.storageKey, resource.sizeBytes, resource.mimeType)) return json({ error: 'UPLOAD_NOT_VERIFIED' }, 409);
    return json({ verified: true });
  } catch {
    return json({ error: 'UPLOAD_VERIFICATION_FAILED' }, 503);
  }
}
