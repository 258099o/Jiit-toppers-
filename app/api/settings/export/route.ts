import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { NextResponse } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore } from '@/lib/http/api';
import { PRIVATE_KEY_PREFIX } from '@/lib/auth/two-factor-pass.mjs';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (value: unknown) => JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? v.toString() : v), 2);

/** Every record this student owns or authored, as one JSON download. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('settings:export', request, 5, 600000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  const userId = auth.user.id;

  try {
    const [preferences, terms, imports, applications, resumes, discussions, replies, experiences, resources, notifications, synced, roomShare] = await Promise.all([
      prisma.userPreference.findUnique({ where: { userId } }),
      prisma.academicTerm.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: { subjects: { include: { grades: true, attendanceSnapshots: true } } },
      }),
      prisma.academicImport.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      prisma.jobApplication.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      prisma.resumeVersion.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      prisma.discussion.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.discussionReply.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.placementExperience.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' }, include: { company: { select: { name: true } } } }),
      prisma.resource.findMany({ where: { uploaderId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      prisma.userSyncItem.findMany({ where: { userId, NOT: { key: { startsWith: PRIVATE_KEY_PREFIX } } }, orderBy: { key: 'asc' } }),
      prisma.roomShare.findUnique({ where: { userId } }),
    ]);

    const body = json({
      exportedAt: new Date().toISOString(),
      format: 'jiit-toppers-export/v1',
      profile: auth.user,
      preferences,
      academics: { terms, imports },
      careers: { applications, resumes, experiences },
      community: { discussions, replies },
      resources,
      notifications,
      // Timetable, planners and trackers as saved by the site's tools (JSON text).
      // Rooms, times and teachers shared for the free-room finder (null when not sharing).
      roomShare,
      syncedTools: synced.filter(item => item.value !== '\u0000').map(item => ({ key: item.key, value: item.value, updatedAt: item.updatedAt })),
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="jiit-toppers-export-${stamp}.json"`,
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  } catch {
    return databaseUnavailable();
  }
}
