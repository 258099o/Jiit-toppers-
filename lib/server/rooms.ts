import 'server-only';

import { prisma } from '@/lib/prisma';
import { buildRoomIndex, buildTeachers, serialiseIndex, type RoomUse, type Teacher } from '@/lib/rooms/free-rooms.mjs';

export type CampusRooms = { rooms: RoomUse[]; teachers: Teacher[]; contributors: number };

const cache = new Map<string, { at: number; body: CampusRooms }>();
const FRESH_MS = 60_000;

/**
 * Room use and teachers on a campus, from the timetables students chose to
 * share. Built from room, weekday, time and teacher only; who shared what
 * never leaves this function.
 */
export async function loadCampusRooms(campus: string): Promise<CampusRooms> {
  const hit = cache.get(campus);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.body;
  const shares = await prisma.roomShare.findMany({ where: { campus }, select: { slots: true } });
  const lists = shares.map(share => (Array.isArray(share.slots) ? (share.slots as unknown[]) : []));
  const body = { rooms: serialiseIndex(buildRoomIndex(lists)), teachers: buildTeachers(lists), contributors: shares.length };
  cache.set(campus, { at: Date.now(), body });
  return body;
}

/** A student's own change shows up straight away instead of after the cache expires. */
export function forgetCampusRooms() {
  cache.clear();
}
