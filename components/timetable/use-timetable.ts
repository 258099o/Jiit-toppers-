'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { CLASS_CHANGES_KEY, isChangeList, weekFrom, type ClassChange } from '@/lib/calendar/class-changes.mjs';
import { MAX_SLOTS, normaliseSlot, type TimetableSlot } from '@/lib/timetable/timetable.mjs';

/** Kept in this browser, and synced with the account when signed in. */
export const TIMETABLE_KEY = 'jiit-toppers:timetable:v1';
const EMPTY: TimetableSlot[] = [];

function isTimetable(value: unknown): value is TimetableSlot[] {
  return Array.isArray(value) && value.length <= MAX_SLOTS && value.every(item => {
    const result = normaliseSlot(item as Record<string, unknown>);
    return result.ok && result.slot.id === (item as TimetableSlot).id;
  });
}

export function useTimetable() {
  return useLocalStorageState<TimetableSlot[]>(TIMETABLE_KEY, EMPTY, isTimetable);
}

const NO_CHANGES: ClassChange[] = [];
/** One-off changes: a class cancelled, moved or added on one date. */
export function useClassChanges() {
  return useLocalStorageState<ClassChange[]>(CLASS_CHANGES_KEY, NO_CHANGES, isChangeList);
}

/** "YYYY-MM-DD" on this device's clock, the same clock the timetable's times are read on. */
export const localYmd = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** The classes that will really be held in the coming seven days, with one-off changes applied. */
export function useComingClasses(now: Date | null) {
  const [slots] = useTimetable();
  const [changes] = useClassChanges();
  const today = now ? localYmd(now) : null;
  return useMemo(() => (today && changes.length ? weekFrom(slots, changes, today) : slots), [slots, changes, today]);
}

/** The current time, refreshed every 30 seconds. Null until mounted, so server and client markup match. */
export function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(new Date()), 0);
    const refresh = () => { if (!document.hidden) setNow(new Date()); };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return now;
}

export function formatIn(minutes: number) {
  if (minutes < 1) return 'now';
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return `in ${hours} h${rest ? ` ${rest} min` : ''}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

export function format12(time: string) {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const KIND_LABEL: Record<TimetableSlot['kind'], string> = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab' };
