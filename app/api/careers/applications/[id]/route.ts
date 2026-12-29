import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { studentDb } from '@/lib/db/as-student';
import { isId } from '@/lib/server/params';
import { applicationSelect } from '@/lib/server/selects';
import { applicationUpdateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, applicationUpdateSchema, 16_000, 'INVALID_APPLICATION');
  if (!parsed.ok) return parsed.response;

  // Optional fields arrive as null when cleared, and are omitted when unchanged.
  const raw = parsed.data;
  const data = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== undefined));

  try {
    // Ownership enforced in the WHERE clause; another student's id simply matches nothing.
    const result = await studentDb(auth.user.id).jobApplication.updateMany({ where: { id, userId: auth.user.id }, data });
    if (result.count === 0) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const application = await studentDb(auth.user.id).jobApplication.findFirst({ where: { id, userId: auth.user.id }, select: applicationSelect });
    return jsonNoStore({ application });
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
    const result = await studentDb(auth.user.id).jobApplication.deleteMany({ where: { id, userId: auth.user.id } });
    if (result.count === 0) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return jsonNoStore({ deleted: true });
  } catch {
    return databaseUnavailable();
  }
}
