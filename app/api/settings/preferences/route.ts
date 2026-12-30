import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { studentDb } from '@/lib/db/as-student';
import { preferencesSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const select = { dashboardWidgets: true, notifyReplies: true, notifyModeration: true, notifyAnnouncements: true } as const;

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const preferences = await studentDb(auth.user.id).userPreference.findUnique({ where: { userId: auth.user.id }, select });
    return jsonNoStore({ preferences });
  } catch {
    return databaseUnavailable();
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'settings:preferences', max: 30, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, preferencesSchema, 8_000, 'INVALID_PREFERENCES');
  if (!parsed.ok) return parsed.response;

  try {
    const preferences = await studentDb(auth.user.id).userPreference.upsert({
      where: { userId: auth.user.id },
      create: { userId: auth.user.id, ...parsed.data },
      update: parsed.data,
      select,
    });
    return jsonNoStore({ preferences });
  } catch {
    return databaseUnavailable();
  }
}
