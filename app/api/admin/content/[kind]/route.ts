import { type NextRequest } from 'next/server';
import type { ZodType } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { broadcastAnnouncement, createContent, isContentKind } from '@/lib/server/admin-content';
import { audit } from '@/lib/server/notify';
import { ADMIN_CONTENT_SCHEMAS } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isContentKind(kind)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const auth = await guard(request, { mutate: true, role: 'ADMIN', rateLimit: { scope: 'admin-content:create', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, ADMIN_CONTENT_SCHEMAS[kind] as ZodType<Record<string, unknown>>, 40_000, 'INVALID_CONTENT');
  if (!parsed.ok) return parsed.response;

  try {
    const data = parsed.data as Record<string, unknown> & { status?: string; title?: string; subjectLabel?: string | null };
    const created = await createContent(kind, data, auth.user.id);
    await audit(auth.user.id, 'CONTENT_CREATED', kind, created.id);
    if (kind === 'announcements' && data.status === 'PUBLISHED') await broadcastAnnouncement(created.id, String(data.title), data.subjectLabel ?? null);
    return jsonNoStore({ item: created }, 201);
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && (error as { code: string }).code === 'P2002') {
      return jsonNoStore({ error: 'DUPLICATE' }, 409);
    }
    return databaseUnavailable();
  }
}
