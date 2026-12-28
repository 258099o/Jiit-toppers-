'use client';

import { useEffect, useState } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { MAX_SLOTS, normaliseSlot, type TimetableSlot } from '@/lib/timetable/timetable.mjs';

/** The timetable lives in this browser only; nothing is sent to JIIT Toppers. */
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
