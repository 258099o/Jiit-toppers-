import { type NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { databaseUnavailable, guard } from '@/lib/http/api';
import { PRIVATE_KEY_PREFIX } from '@/lib/auth/two-factor-pass.mjs';
import { asStudent } from '@/lib/db/as-student';
import { REMOVED } from '@/lib/db/sync-items.mjs';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (value: unknown) => JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? v.toString() : v), 2);

/** Every record this student owns or authored, as one JSON download. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { rateLimit: { scope: 'settings:export', max: 5, windowMs: 600_000 } });
  if (!auth.ok) return auth.response;
  const userId = auth.user.id;

  try {
    // Private records are read as this student; the database refuses anyone else's.
    const { preferences, terms, imports, applications, resumes, notifications, synced, roomShare, batchTimetable } = await asStudent(userId, async tx => ({
      preferences: await tx.userPreference.findUnique({ where: { userId } }),
      terms: await tx.academicTerm.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: { subjects: { include: { grades: true, attendanceSnapshots: true } } },
      }),
      imports: await tx.academicImport.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      applications: await tx.jobApplication.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      resumes: await tx.resumeVersion.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      notifications: await tx.notification.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      synced: await tx.userSyncItem.findMany({ where: { userId, NOT: { key: { startsWith: PRIVATE_KEY_PREFIX } } }, orderBy: { key: 'asc' } }),
      roomShare: await tx.roomShare.findUnique({ where: { userId } }),
      batchTimetable: await tx.batchTimetable.findUnique({ where: { userId } }),
    }));
    const [discussions, replies, experiences, resources] = await Promise.all([
      prisma.discussion.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.discussionReply.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.placementExperience.findMany({ where: { authorId: userId }, orderBy: { createdAt: 'asc' }, include: { company: { select: { name: true } } } }),
      prisma.resource.findMany({ where: { uploaderId: userId }, orderBy: { createdAt: 'asc' } }),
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
      // The timetable shared with your batch (null when not sharing).
      batchTimetable,
      syncedTools: synced.filter(item => item.value !== REMOVED).map(item => ({ key: item.key, value: item.value, updatedAt: item.updatedAt })),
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
