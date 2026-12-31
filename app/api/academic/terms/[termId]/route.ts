import { NextResponse, type NextRequest } from 'next/server';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { guard } from '@/lib/http/api';
import { forgetUserAcademics } from '@/lib/server/academic-cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ termId: string }> }) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'academic-term:delete', max: 10, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const { termId } = await params;

  try {
    const term = await studentDb(auth.user.id).academicTerm.findFirst({ where: { id: termId, userId: auth.user.id }, select: { id: true } });
    if (!term) return jsonNoStore({ error: 'TERM_NOT_FOUND' }, 404);

    // Never delete database metadata while a future private object still needs storage cleanup.
    const storedImport = await studentDb(auth.user.id).academicImport.findFirst({
      where: { userId: auth.user.id, termId, storageKey: { not: null } },
      select: { id: true },
    });
    if (storedImport) return jsonNoStore({ error: 'STORAGE_CLEANUP_REQUIRED' }, 409);

    await asStudent(auth.user.id, async tx => {
      await tx.academicImport.deleteMany({ where: { userId: auth.user.id, termId } });
      await tx.academicTerm.delete({ where: { id: termId, userId: auth.user.id } });
    });
    await forgetUserAcademics(auth.user.id);
    return jsonNoStore({ deleted: true });
  } catch {
    return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
  }
}
