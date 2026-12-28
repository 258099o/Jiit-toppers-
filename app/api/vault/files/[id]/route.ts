import { NextResponse, type NextRequest } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';
import { isId } from '@/lib/server/params';
import { driveToken } from '@/lib/server/vault-drive';
import { clearVaultIndex } from '@/lib/server/vault-index';
import { DriveError, isGoogleDocument, openFile } from '@/lib/vault/drive-api.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Types a browser shows without running anything from the file. The rest are always downloaded. */
const INLINE = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/plain']);

/** Sends a published file from Drive to a signed-in student. The Drive link and token never reach the browser. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const navigating = request.headers.get('sec-fetch-dest') === 'document';
  /** Someone who tapped a link gets a page, not JSON. */
  const refuse = (error: string, status: number) => (navigating ? NextResponse.redirect(new URL(`/vault?file=${error === 'AUTH_REQUIRED' ? 'sign-in' : status === 404 || status === 410 ? 'gone' : 'later'}`, request.nextUrl.origin)) : jsonNoStore({ error }, status));

  if (!(await allowAsync('vault:file', request, 60, 60_000))) return refuse('RATE_LIMITED', 429);
  const auth = await guard(request, { rateLimit: false });
  if (!auth.ok) return auth.response.status === 401 ? refuse('AUTH_REQUIRED', 401) : auth.response;
  const { id } = await params;
  if (!isId(id)) return refuse('NOT_FOUND', 404);

  let file;
  try {
    file = await prisma.driveFile.findUnique({ where: { id }, select: { id: true, driveId: true, name: true, mimeType: true, status: true, missingAt: true, folder: { select: { accountId: true } } } });
  } catch {
    return refuse('DATABASE_UNAVAILABLE', 503);
  }
  const reviewer = auth.user.role === 'ADMIN' || auth.user.role === 'MODERATOR';
  if (!file || (file.status !== 'PUBLISHED' && !reviewer)) return refuse('NOT_FOUND', 404);
  if (file.missingAt) return refuse('FILE_REMOVED', 410);

  try {
    const google = isGoogleDocument(file.mimeType);
    const upstream = await openFile(await driveToken(file.folder.accountId), file.driveId, file.mimeType, { range: request.headers.get('range') });
    const type = google ? 'application/pdf' : file.mimeType;
    const inline = INLINE.has(type) && request.nextUrl.searchParams.get('download') !== '1';
    const name = google && !/\.pdf$/i.test(file.name) ? `${file.name}.pdf` : file.name;
    const headers = new Headers({
      'Content-Type': inline ? (type === 'text/plain' ? 'text/plain; charset=utf-8' : type) : 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    for (const header of ['content-length', 'content-range', 'accept-ranges']) {
      const value = upstream.headers.get(header);
      if (value) headers.set(header, value);
    }
    return new NextResponse(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
  } catch (error) {
    if (error instanceof DriveError && error.code === 'DRIVE_NOT_FOUND') {
      await prisma.driveFile.updateMany({ where: { id: file.id }, data: { missingAt: new Date() } }).catch(() => undefined);
      clearVaultIndex();
      return refuse('FILE_REMOVED', 410);
    }
    return refuse('FILE_UNAVAILABLE', 503);
  }
}
