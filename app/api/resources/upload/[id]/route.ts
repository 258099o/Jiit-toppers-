import { allowAsync } from '@/lib/server/ip-throttle';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAppUser } from '@/lib/auth/current-user';
import { prisma } from '@/lib/prisma';
import { verifyDriveUpload } from '@/lib/drive-upload';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  if (!(await allowAsync('resources:upload:verify', request, 15, 60000))) return json({ error: 'RATE_LIMITED' }, 429);
  const user = await requireAppUser();
  if (!user.ok) return json({ error: user.code }, user.status);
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
