'use client';

import { useSyncExternalStore } from 'react';
import { ATTENDANCE_HISTORY_KEY, recordAttendance, type AttendanceHistory } from '@/lib/attendance/history.mjs';

const EVENT = 'jiit-toppers:attendance-history';
let cacheRaw: string | null | undefined;
let cacheValue: AttendanceHistory | null = null;

function read(): AttendanceHistory | null {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(ATTENDANCE_HISTORY_KEY); } catch { /* storage blocked */ }
  if (raw === cacheRaw) return cacheValue;
  cacheRaw = raw;
  try { cacheValue = raw ? (JSON.parse(raw) as AttendanceHistory) : null; } catch { cacheValue = null; }
  return cacheValue;
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', callback); };
}

export function useAttendanceHistory() {
  return useSyncExternalStore(subscribe, read, () => null);
}

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Saves today's portal counts on this device; the account sync picks the change up. */
export function rememberAttendance(semester: string, subjects: Parameters<typeof recordAttendance>[2], target?: number) {
  const next = recordAttendance(read(), semester, subjects, today(), target);
  try { window.localStorage.setItem(ATTENDANCE_HISTORY_KEY, JSON.stringify(next)); } catch { return; }
  window.dispatchEvent(new Event(EVENT));
}

export function rememberTarget(target: number) {
  const current = read();
  if (!current || current.target === target) return;
  try { window.localStorage.setItem(ATTENDANCE_HISTORY_KEY, JSON.stringify({ ...current, target })); } catch { return; }
  window.dispatchEvent(new Event(EVENT));
}
