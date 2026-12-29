import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { updateResumeVersion } from '@/lib/careers/update-resume-version.mjs';
import { isId } from '@/lib/server/params';
import { resumeSelect } from '@/lib/server/selects';
import { resumeUpdateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, resumeUpdateSchema, 8_000, 'INVALID_RESUME');
  if (!parsed.ok) return parsed.response;
  const data = Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined));

  try {
    const resume = await asStudent(auth.user.id, tx => updateResumeVersion(tx, {
      userId: auth.user.id,
      resumeId: id,
      data,
      select: resumeSelect,
    }));
    if (!resume) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return jsonNoStore({ resume });
  } catch {
    return databaseUnavailable();
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    const result = await studentDb(auth.user.id).resumeVersion.deleteMany({ where: { id, userId: auth.user.id } });
    if (result.count === 0) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return jsonNoStore({ deleted: true });
  } catch {
    return databaseUnavailable();
  }
}
