'use client';

import { useEffect } from 'react';
import { SYNC_ITEMS } from '@/lib/sync/keys.mjs';
import type { ViewerState } from '@/lib/auth/viewer';
import { LAST_ACTIVE_KEY } from '@/lib/client/idle';

const META_KEY = 'jt-sync-meta';
const LOCAL_EVENT = 'jiit-local-storage-change';
export const SYNC_STATUS_EVENT = 'jt-sync-status';
export const SYNC_NOW_EVENT = 'jt-sync-now';
/** Ask the agent to save pending changes now; it answers with SYNC_FLUSHED_EVENT. */
export const SYNC_FLUSH_EVENT = 'jt-sync-flush';
export const SYNC_FLUSHED_EVENT = 'jt-sync-flushed';

type Known = Record<string, { raw: string | null; at: number }>;
type Meta = { userId: string | null; known: Known; lastSync: number };
type Remote = { key: string; value: string | null; updatedAt: number };

const readMeta = (): Meta => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(META_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object') return { userId: parsed.userId ?? null, known: parsed.known ?? {}, lastSync: parsed.lastSync ?? 0 };
  } catch { /* corrupted */ }
  return { userId: null, known: {}, lastSync: 0 };
};
const writeMeta = (meta: Meta) => { try { window.localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* full */ } };
const get = (key: string) => { try { return window.localStorage.getItem(key); } catch { return null; } };
const set = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* full */ }
};

/** Tell every tool on the page that its saved data changed under it. */
function announce(key: string) {
  const item = SYNC_ITEMS.find(entry => entry.key === key);
  window.dispatchEvent(new StorageEvent('storage', { key }));
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT, { detail: key }));
  if (item?.event) window.dispatchEvent(new Event(item.event));
}

function status(state: 'synced' | 'syncing' | 'offline', at?: number) {
  window.dispatchEvent(new CustomEvent(SYNC_STATUS_EVENT, { detail: { state, at } }));
}

/**
 * Keeps the signed-in student's timetable, planners, trackers and settings
 * in their account. On load it takes newer copies from the account and
 * sends newer local ones up; while the page is open it sends each change a
 * moment after it happens and checks for changes from other devices when
 * the tab comes back into view. When the student signs out, their personal
 * data is removed from this browser (it stays in the account).
 */
export function SyncAgent({ state, userId }: { state: ViewerState; userId: string | null }) {
  useEffect(() => {
    if (state === 'signed-out') {
      // A fresh sign-in starts its inactivity clock from zero.
      try { window.localStorage.removeItem(LAST_ACTIVE_KEY); } catch { /* storage blocked */ }
      const meta = readMeta();
      if (meta.userId) {
        // Only what is safely in the account is removed; anything not yet
        // synced stays here rather than being lost.
        for (const item of SYNC_ITEMS) {
          if (!item.personal) continue;
          const known = meta.known[item.key];
          if (known && known.raw === get(item.key)) { set(item.key, null); announce(item.key); }
        }
        writeMeta({ userId: null, known: {}, lastSync: 0 });
        // Saved offline copies of pages can show the last person's name and data.
        navigator.serviceWorker?.controller?.postMessage({ type: 'jt-clear-pages' });
      }
      return;
    }
    if (state !== 'signed-in' || !userId) return;
    // A different account on this device: drop the previous person's saved pages.
    if (readMeta().userId && readMeta().userId !== userId) navigator.serviceWorker?.controller?.postMessage({ type: 'jt-clear-pages' });

    let alive = true;
    let pushTimer = 0;
    let pulling = false;
    let meta = readMeta();

    // Someone else used this browser before: start from this student's own data.
    if (meta.userId && meta.userId !== userId) {
      for (const item of SYNC_ITEMS) if (item.personal) { set(item.key, null); announce(item.key); }
      meta = { userId, known: {}, lastSync: 0 };
    }
    meta.userId = userId;
    writeMeta(meta);

    const push = async (keepalive = false) => {
      window.clearTimeout(pushTimer);
      const items: Remote[] = [];
      for (const { key } of SYNC_ITEMS) {
        const raw = get(key);
        const known = meta.known[key];
        if (known && known.raw === raw) continue;
        if (!known && raw === null) continue;
        const at = Date.now();
        meta.known[key] = { raw, at };
        items.push({ key, value: raw, updatedAt: at });
      }
      if (!items.length) return;
      writeMeta(meta);
      status('syncing');
      try {
        const res = await fetch('/api/me/sync', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }), keepalive });
        if (!res.ok) throw new Error(String(res.status));
        meta.lastSync = Date.now();
        writeMeta(meta);
        status('synced', meta.lastSync);
      } catch {
        // Try again on the next change or check.
        for (const item of items) delete meta.known[item.key];
        writeMeta(meta);
        status('offline');
      }
    };

    const pull = async () => {
      if (pulling) return;
      pulling = true;
      try {
        const res = await fetch('/api/me/sync', { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const { items } = (await res.json()) as { items: Remote[] };
        if (!alive) return;
        const remote = new Map(items.map(item => [item.key, item]));
        for (const { key } of SYNC_ITEMS) {
          const server = remote.get(key);
          if (!server) continue;
          const raw = get(key);
          const known = meta.known[key];
          // Local edits since the last sync count as "now"; data that was in
          // this browser before the student ever synced counts as oldest.
          const localAt = known ? (known.raw === raw ? known.at : Date.now()) : 0;
          if (server.updatedAt > localAt && server.value !== raw) {
            set(key, server.value);
            meta.known[key] = { raw: server.value, at: server.updatedAt };
            announce(key);
          } else if (server.value === raw) {
            meta.known[key] = { raw, at: Math.max(localAt, server.updatedAt) };
          }
        }
        meta.lastSync = Date.now();
        writeMeta(meta);
        status('synced', meta.lastSync);
        await push();
      } catch {
        status('offline');
      } finally {
        pulling = false;
      }
    };

    const schedule = () => {
      window.clearTimeout(pushTimer);
      pushTimer = window.setTimeout(() => void push(), 1200);
    };
    const changed = () => {
      for (const { key } of SYNC_ITEMS) {
        const known = meta.known[key];
        const raw = get(key);
        if ((known ? known.raw : null) !== raw) { schedule(); return; }
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') void push(true);
      else if (Date.now() - meta.lastSync > 30_000) void pull();
    };

    void pull();
    const poll = window.setInterval(changed, 4000);
    const events = [LOCAL_EVENT, 'storage', ...SYNC_ITEMS.flatMap(item => (item.event ? [item.event] : []))];
    // Our own announcements also fire these; `changed` ignores what is already known.
    for (const name of events) window.addEventListener(name, changed);
    const onSyncNow = () => void pull();
    const onFlush = () => { void push().finally(() => window.dispatchEvent(new Event(SYNC_FLUSHED_EVENT))); };
    window.addEventListener(SYNC_FLUSH_EVENT, onFlush);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(SYNC_NOW_EVENT, onSyncNow);
    window.addEventListener('pagehide', () => void push(true));

    return () => {
      alive = false;
      window.clearInterval(poll);
      window.clearTimeout(pushTimer);
      for (const name of events) window.removeEventListener(name, changed);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(SYNC_NOW_EVENT, onSyncNow);
      window.removeEventListener(SYNC_FLUSH_EVENT, onFlush);
    };
  }, [state, userId]);

  return null;
}
