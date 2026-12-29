import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { createResumeVersion } from '@/lib/careers/create-resume-version.mjs';
import { withIdempotency } from '@/lib/http/idempotency';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { resumeSelect } from '@/lib/server/selects';
import { resumeCreateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const resumes = await studentDb(auth.user.id).resumeVersion.findMany({ where: { userId: auth.user.id }, orderBy: [{ isPrimary: 'desc' }, { updatedAt: 'desc' }], select: resumeSelect });
    return jsonNoStore({ resumes });
  } catch {
    return databaseUnavailable();
  }
}

/** Resume versions are links (e.g. Google Drive) the student controls; files are not uploaded here. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, resumeCreateSchema, 8_000, 'INVALID_RESUME');
    if (!parsed.ok) return parsed.response;
    try {
      const resume = await asStudent(auth.user.id, tx => createResumeVersion(tx, {
        userId: auth.user.id,
        data: parsed.data,
        select: resumeSelect,
        maxResumes: 30,
      }));
      if (!resume) return jsonNoStore({ error: 'LIMIT_REACHED' }, 409);
      return jsonNoStore({ resume }, 201);
    } catch {
      return databaseUnavailable();
    }
  });
}
