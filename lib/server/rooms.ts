import 'server-only';

import { prisma } from '@/lib/prisma';
import { buildRoomIndex, buildTeachers, serialiseIndex, type RoomUse, type Teacher } from '@/lib/rooms/free-rooms.mjs';
import { cacheDelete, cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { masterRoomShares } from '@/lib/timetable/master-query.mjs';
import { masterAllSchedules } from '@/lib/timetable/master-data';

export type CampusRooms = { rooms: RoomUse[]; teachers: Teacher[]; contributors: number };

const FRESH_SECONDS = 60;
const keyFor = (campus: string) => `rooms:even-2027-master:v1:${campus}`;

/**
 * Room use and teachers on a campus, from the timetables students chose to
 * share. Cached via Redis/memory so all horizontal instances share updates.
 */
export async function loadCampusRooms(campus: string): Promise<CampusRooms> {
  const hit = await cacheGetJson<CampusRooms>(keyFor(campus));
  if (hit) return hit;

  const shares = await prisma.roomShare.findMany({
    where: { campus },
    select: { slots: true },
    orderBy: { updatedAt: 'desc' },
    take: 1000,
  });
  const officialShares = masterRoomShares(masterAllSchedules,campus);
  const lists = [...officialShares, ...shares.map(share => (Array.isArray(share.slots) ? (share.slots as unknown[]) : []))];
  const body: CampusRooms = {
    rooms: serialiseIndex(buildRoomIndex(lists)),
    teachers: buildTeachers(lists),
    contributors: shares.length + (officialShares.length ? 1 : 0),
  };
  await cacheSetJson(keyFor(campus), body, FRESH_SECONDS);
  return body;
}

/** A student's own change shows up straight away across Redis & local cache. */
export async function forgetCampusRooms() {
  await Promise.all([
    cacheDelete(keyFor('62')),
    cacheDelete(keyFor('128')),
    cacheDelete(keyFor('SECTOR_62')),
    cacheDelete(keyFor('SECTOR_128')),
  ]);
}
