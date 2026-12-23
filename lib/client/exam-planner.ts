'use client';

import type { ExamSlot } from '@/lib/portal/protocol.mjs';

/** The exam planner's list, shared by Exams, the dashboard and the exam-day checklist. */
export const PLANNER_KEY = 'jiit-toppers:exam-events:v1';
export const PLANNER_EVENT = 'jiit-toppers:exam-events-changed';

export function to24h(time: string | null | undefined) {
  if (!time) return null;
  const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

/**
 * Adds datesheet slots to the exam planner, skipping ones already there.
 * With `upcomingOnly`, papers that are already over are left out (used by the
 * automatic sync, so it never fills the planner with old exams).
 */
export function addSlotsToPlanner(slots: ExamSlot[], eventName: string, { upcomingOnly = false } = {}) {
  let existing: { title: string; startsAt: string }[] = [];
  try { existing = JSON.parse(window.localStorage.getItem(PLANNER_KEY) ?? '[]'); } catch { existing = []; }
  if (!Array.isArray(existing)) existing = [];
  let added = 0;
  const next = [...existing];
  const cutoff = Date.now() - 6 * 3_600_000;
  for (const slot of slots) {
    if (!slot.date) continue;
    const start = new Date(`${slot.date}T${to24h(slot.start) ?? '09:00'}`);
    if (Number.isNaN(start.getTime()) || (upcomingOnly && start.getTime() < cutoff)) continue;
    const endTime = to24h(slot.end);
    const end = endTime ? new Date(`${slot.date}T${endTime}`) : null;
    const title = `${slot.name} · ${eventName}`.slice(0, 120);
    if (next.some(item => item.title === title && item.startsAt === start.toISOString())) continue;
    next.push({ id: window.crypto.randomUUID(), title, subjectCode: slot.code.slice(0, 24), startsAt: start.toISOString(), endsAt: end && end > start ? end.toISOString() : null, venue: [slot.room, slot.seat && `Seat ${slot.seat}`].filter(Boolean).join(' · ').slice(0, 120), sourceUrl: '', createdAt: new Date().toISOString() } as never);
    added += 1;
  }
  if (!added) return 0;
  const sorted = next.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 100);
  window.localStorage.setItem(PLANNER_KEY, JSON.stringify(sorted));
  window.dispatchEvent(new Event(PLANNER_EVENT));
  return added;
}
