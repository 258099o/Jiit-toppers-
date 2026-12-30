'use client';

import { useSyncExternalStore } from 'react';
import { forgetAddonSession } from '@/lib/client/connect-addon';
import type { PortalSession, SubjectAttendance } from '@/lib/portal/protocol.mjs';

/**
 * The JIIT portal session lives only in this browser. By default it is kept
 * in this tab (sessionStorage); with "stay connected" it is kept on this
 * device (localStorage) until JIIT's own session expires or the student
 * presses Disconnect. JIIT Toppers' servers never keep a copy, and the
 * portal password is never stored anywhere.
 */
const SESSION_KEY = 'jiit-toppers:portal-session:v1';
const SNAPSHOT_KEY = 'jiit-toppers:portal-attendance:v1';
const EVENT = 'jiit-toppers:portal-changed';

/** `source` is set when the student imported the page themselves instead of syncing from JIIT. */
export type AttendanceSnapshot = { semesterCode: string; savedAt: string; subjects: SubjectAttendance[]; source?: 'import' };

const DEVICE_KEY = 'jiit-toppers:portal-on-device:v1';

function onDevice() {
  try { return window.localStorage.getItem(DEVICE_KEY) === '1'; } catch { return false; }
}

function read(key: string) {
  try {
    return window.sessionStorage.getItem(key) ?? (onDevice() ? window.localStorage.getItem(key) : null);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
    } else if (onDevice()) {
      window.localStorage.setItem(key, value);
    } else {
      window.sessionStorage.setItem(key, value);
    }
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

/** stayConnected keeps the session on this device until JIIT expires it. */
export function savePortalSession(session: PortalSession, options: { stayConnected?: boolean } = {}) {
  try {
    if (options.stayConnected) window.localStorage.setItem(DEVICE_KEY, '1');
    else window.localStorage.removeItem(DEVICE_KEY);
  } catch { /* storage blocked */ }
  write(SESSION_KEY, JSON.stringify(session));
}

/** After JIIT agreed to extend the session: same token, a later end time. Keeps where it is stored. */
export function markPortalSessionRenewed(session: PortalSession, hours = 6) {
  write(SESSION_KEY, JSON.stringify({ ...session, expiresAt: new Date(Date.now() + hours * 3_600_000).toISOString() }));
}

/** Marks the session as ended so every view offers to reconnect. */
export function markPortalSessionEnded(session: PortalSession) {
  write(SESSION_KEY, JSON.stringify({ ...session, expiresAt: new Date(0).toISOString() }));
}

export function clearPortalSession() {
  write(SNAPSHOT_KEY, null);
  write(SESSION_KEY, null);
  try { window.localStorage.removeItem(DEVICE_KEY); } catch { /* storage blocked */ }
  forgetAddonSession();
}

/** Whether a new session should be kept on this device (default yes). */
const STAY_PREF_KEY = 'jiit-toppers:portal-stay-connected:v1';
export function stayConnectedPreference() {
  try { return window.localStorage.getItem(STAY_PREF_KEY) !== '0'; } catch { return true; }
}
export function setStayConnectedPreference(value: boolean) {
  try { window.localStorage.setItem(STAY_PREF_KEY, value ? '1' : '0'); } catch { /* storage blocked */ }
}

/** Reads the current session outside React (background sync). */
export function currentPortalSession(): PortalSession | null {
  return parse<PortalSession>(read(SESSION_KEY));
}

export function currentAttendanceSnapshot(): AttendanceSnapshot | null {
  return parse<AttendanceSnapshot>(read(SNAPSHOT_KEY));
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
  const { token, instituteId, memberId, clientId, memberType, name, enrollmentNo, username, tokenDate } = session;
  return { token, instituteId, memberId, clientId, memberType, name, enrollmentNo, ...(username ? { username } : {}), ...(tokenDate ? { tokenDate } : {}) };
}
