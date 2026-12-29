import { type NextRequest } from 'next/server';
import { submitTeacherCabin } from '@/lib/rooms/submit-cabin.mjs';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { limitAddress } from '@/lib/server/ip-throttle';
import { CAMPUSES, cleanCabin, cleanTeacher, teacherKey } from '@/lib/rooms/free-rooms.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const campusSchema = z.enum(CAMPUSES as unknown as [string, ...string[]]);
const postSchema = z.object({ campus: campusSchema, teacher: z.string().max(80), cabin: z.string().max(80), credit: z.boolean().optional() }).strict();

/** Approved cabins on a campus, credited to the student who added them when they agreed to it. */
export async function GET(request: NextRequest) {
  const limited = await limitAddress('cabins-get', request, 600, 60_000);
  if (limited) return limited;
  const campus = campusSchema.safeParse(request.nextUrl.searchParams.get('campus') ?? '62');
  if (!campus.success) return jsonNoStore({ error: 'INVALID_CAMPUS' }, 400);
  try {
    const rows = await prisma.teacherCabin.findMany({
      where: { campus: campus.data, status: 'APPROVED' },
      orderBy: { reviewedAt: 'desc' },
      select: { teacherKey: true, teacherName: true, cabin: true, reviewedAt: true, showCredit: true, submitter: { select: { name: true } } },
      take: 2_000,
    });
    // The most recently approved cabin wins for each teacher.
    const byTeacher = new Map<string, { teacherKey: string; teacherName: string; cabin: string; checkedAt: string | null; addedBy: string | null }>();
    for (const row of rows) {
      if (byTeacher.has(row.teacherKey)) continue;
      const addedBy = row.showCredit ? row.submitter?.name?.trim() || 'a JIIT student' : null;
      byTeacher.set(row.teacherKey, { teacherKey: row.teacherKey, teacherName: row.teacherName, cabin: row.cabin, checkedAt: row.reviewedAt?.toISOString() ?? null, addedBy });
    }
    return jsonNoStore({ cabins: [...byTeacher.values()] });
  } catch {
    return databaseUnavailable();
  }
}

/** Suggests a teacher's cabin. It stays hidden until a moderator approves it. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'cabins-post', max: 10, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, postSchema, 2_000, 'INVALID_CABIN');
  if (!parsed.ok) return parsed.response;
  const teacherName = cleanTeacher(parsed.data.teacher);
  const key = teacherName ? teacherKey(teacherName) : null;
  const cabin = cleanCabin(parsed.data.cabin);
  if (!teacherName || !key) return jsonNoStore({ error: 'INVALID_CABIN', issues: [{ path: 'teacher', message: "Enter the teacher's name." }] }, 400);
  if (!cabin) return jsonNoStore({ error: 'INVALID_CABIN', issues: [{ path: 'cabin', message: 'Enter the cabin as a room or block, like "FF-12, ABB".' }] }, 400);
  try {
    const showCredit = parsed.data.credit ?? true;
    const submitted = await prisma.$transaction(tx => submitTeacherCabin(tx, {
      submittedById: auth.user.id,
      campus: parsed.data.campus,
      teacherKey: key,
      teacherName,
      cabin,
      showCredit,
      maxPending: 20,
    }));
    if (!submitted) return jsonNoStore({ error: 'RATE_LIMITED', message: 'Many of your cabins are still waiting to be checked. You can add more once some are approved.' }, 429);
    return jsonNoStore({ submitted: true }, 201);
  } catch {
    return databaseUnavailable();
  }
}
