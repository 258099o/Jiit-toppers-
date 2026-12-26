import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { preferencesSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const select = { dashboardWidgets: true, notifyReplies: true, notifyModeration: true, notifyAnnouncements: true } as const;

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const preferences = await prisma.userPreference.findUnique({ where: { userId: auth.user.id }, select });
    return jsonNoStore({ preferences });
  } catch {
    return databaseUnavailable();
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await allowAsync('settings:preferences', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, preferencesSchema, 8_000, 'INVALID_PREFERENCES');
  if (!parsed.ok) return parsed.response;

  try {
    const preferences = await prisma.userPreference.upsert({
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
