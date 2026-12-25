import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle'
import { forgetCampusRooms } from '@/lib/server/rooms';
import { CAMPUSES, MAX_SHARED_SLOTS, roomsFromTimetable } from '@/lib/rooms/free-rooms.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const putSchema = z
  .object({
    campus: z.enum(CAMPUSES as unknown as [string, ...string[]]),
    slots: z
      .array(
        z.object({
          day: z.number().int().min(1).max(7),
          start: z.string().max(5),
          end: z.string().max(5),
          room: z.string().max(60),
          teacher: z.string().max(80).optional(),
        }).strict(),
      )
      .max(MAX_SHARED_SLOTS * 2),
  })
  .strict();

/** Whether the caller shares their rooms, and for which campus. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('rooms-mine', request, 60, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const row = await prisma.roomShare.findUnique({ where: { userId: auth.user.id }, select: { campus: true, updatedAt: true } });
    return jsonNoStore({ sharing: !!row, campus: row?.campus ?? null, updatedAt: row?.updatedAt ?? null });
  } catch {
    return databaseUnavailable();
  }
}

/** Shares (or refreshes) the caller's rooms. Only room, weekday, time and teacher are kept. */
export async function PUT(request: NextRequest) {
  if (!(await allowAsync('rooms-put', request, 20, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, putSchema, 40_000, 'INVALID_ROOMS');
  if (!parsed.ok) return parsed.response;
  // The server reduces the slots itself, whatever the client sent.
  const slots = roomsFromTimetable(parsed.data.slots);
  try {
    await prisma.roomShare.upsert({
      where: { userId: auth.user.id },
      create: { userId: auth.user.id, campus: parsed.data.campus, slots },
      update: { campus: parsed.data.campus, slots },
    });
    forgetCampusRooms();
    return jsonNoStore({ sharing: true, campus: parsed.data.campus, rooms: new Set(slots.map(s => s.room)).size });
  } catch {
    return databaseUnavailable();
  }
}

/** Stops sharing and deletes what was shared. */
export async function DELETE(request: NextRequest) {
  if (!(await allowAsync('rooms-put', request, 20, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  try {
    await prisma.roomShare.deleteMany({ where: { userId: auth.user.id } });
    forgetCampusRooms();
    return jsonNoStore({ sharing: false });
  } catch {
    return databaseUnavailable();
  }
}
