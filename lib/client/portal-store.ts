'use client';

import { useSyncExternalStore } from 'react';
import type { PortalSession, SubjectAttendance } from '@/lib/portal/protocol.mjs';

/**
 * The JIIT portal session lives only in this browser tab (sessionStorage):
 * closing the tab or pressing Disconnect forgets it. JIIT Toppers' servers
 * never keep a copy.
 */
const SESSION_KEY = 'jiit-toppers:portal-session:v1';
const SNAPSHOT_KEY = 'jiit-toppers:portal-attendance:v1';
const EVENT = 'jiit-toppers:portal-changed';

export type AttendanceSnapshot = { semesterCode: string; savedAt: string; subjects: SubjectAttendance[] };

function read(key: string) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // Storage blocked (private mode): the session simply won't survive a reload.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function isExpired(session: PortalSession | null, now = Date.now()) {
  if (!session) return true;
  return session.expiresAt ? new Date(session.expiresAt).getTime() - 30_000 < now : false;
}

export function savePortalSession(session: PortalSession) {
  write(SESSION_KEY, JSON.stringify(session));
}

export function clearPortalSession() {
  write(SNAPSHOT_KEY, null);
  write(SESSION_KEY, null);
}

export function saveAttendanceSnapshot(snapshot: AttendanceSnapshot) {
  write(SNAPSHOT_KEY, JSON.stringify(snapshot));
}

/** Raw string snapshots keep useSyncExternalStore referentially stable. */
export function usePortalSession(): PortalSession | null {
  const raw = useSyncExternalStore(subscribe, () => read(SESSION_KEY), () => null);
  return parse<PortalSession>(raw);
}

export function useAttendanceSnapshot(): AttendanceSnapshot | null {
  const raw = useSyncExternalStore(subscribe, () => read(SNAPSHOT_KEY), () => null);
  return parse<AttendanceSnapshot>(raw);
}

export function contextOf(session: PortalSession) {
  const { token, instituteId, memberId, clientId, memberType, name, enrollmentNo } = session;
  return { token, instituteId, memberId, clientId, memberType, name, enrollmentNo };
}
