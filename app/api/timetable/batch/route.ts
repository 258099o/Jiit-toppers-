import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { studentDb } from '@/lib/db/as-student';
import { prisma } from '@/lib/prisma';
import { pickBatchTimetable, sharedSlots, termStart } from '@/lib/timetable/batch.mjs';
import { masterBatchFallback } from '@/lib/timetable/master-query.mjs';
import schedules from '@/lib/timetable/master-schedules.json';
import { MAX_SLOTS } from '@/lib/timetable/timetable.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const putSchema = z.object({
  slots: z.array(z.object({
    day: z.number().int().min(1).max(7),
    start: z.string().max(5),
    end: z.string().max(5),
    subject: z.string().max(80),
    kind: z.string().max(10),
    room: z.string().max(60).optional(),
    teacher: z.string().max(80).optional(),
    code: z.string().max(40).optional(),
  }).strict()).min(1).max(MAX_SLOTS),
}).strict();

type Me = { id: string; batch: string | null; currentSemester: number | null; campus: { code: string } | null };
/** The caller's batch always comes from their profile, never from the request. */
const classOf = (user: Me) => (user.batch && user.currentSemester && user.campus ? { campus: user.campus.code, semester: user.currentSemester, batch: user.batch } : null);

/** The timetable the caller's batch shares this term, without saying who shared it. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { rateLimit: { scope: 'batch-timetable-get', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const mine = classOf(auth.user);
  if (!mine) return jsonNoStore({ batch: null, sharing: false, timetable: null });
  try {
    const rows = await prisma.batchTimetable.findMany({
      where: { ...mine, updatedAt: { gte: termStart() } },
      orderBy: { updatedAt: 'desc' },
      take: 60,
      select: { userId: true, slots: true, updatedAt: true },
    });
    const peerPick = pickBatchTimetable(rows.filter(row => row.userId !== auth.user.id));
    const officialSlots = masterBatchFallback(schedules, mine.campus, mine.semester, mine.batch);
    const fallbackPick = !peerPick && officialSlots ? { slots: officialSlots, students: 1, updatedAt: new Date().toISOString() } : null;
    return jsonNoStore({
      batch: mine.batch,
      sharing: rows.some(row => row.userId === auth.user.id),
      timetable: peerPick ?? fallbackPick,
      official: Boolean(fallbackPick),
    });
  } catch {
    return databaseUnavailable();
  }
}

/** Shares (or refreshes) the caller's timetable with their batch. */
export async function PUT(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'batch-timetable-put', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const mine = classOf(auth.user);
  if (!mine) return jsonNoStore({ error: 'BATCH_REQUIRED' }, 409);
  const parsed = await parseBody(request, putSchema, 60_000, 'INVALID_TIMETABLE');
  if (!parsed.ok) return parsed.response;
  const slots = sharedSlots(parsed.data.slots);
  if (!slots.length) return jsonNoStore({ error: 'INVALID_TIMETABLE' }, 400);
  try {
    await studentDb(auth.user.id).batchTimetable.upsert({ where: { userId: auth.user.id }, create: { userId: auth.user.id, ...mine, slots }, update: { ...mine, slots } });
    return jsonNoStore({ sharing: true, batch: mine.batch, classes: slots.length });
  } catch {
    return databaseUnavailable();
  }
}

/** Stops sharing and deletes the shared copy. */
export async function DELETE(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'batch-timetable-put', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  try {
    await studentDb(auth.user.id).batchTimetable.deleteMany({ where: { userId: auth.user.id } });
    return jsonNoStore({ sharing: false });
  } catch {
    return databaseUnavailable();
  }
}
