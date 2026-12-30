'use client';

import { useEffect } from 'react';
import { SYNC_ITEMS, SYNC_KEYS, SYNC_MAX_VALUE } from '@/lib/sync/keys.mjs';
import { decide, localTime, markSaved, noteChanges, planPush, type SyncChange, type SyncMeta } from '@/lib/sync/state.mjs';
import type { ViewerState } from '@/lib/auth/viewer';
import { LAST_ACTIVE_KEY } from '@/lib/client/idle';
import { clearPortalSession } from '@/lib/client/portal-store';

const META_KEY = 'jt-sync-meta';
const LOCAL_EVENT = 'jiit-local-storage-change';
/** Coming back to the page checks for other devices' changes at most this often. */
const RECHECK_MS = 10_000;
export const SYNC_STATUS_EVENT = 'jt-sync-status';
export const SYNC_NOW_EVENT = 'jt-sync-now';
/** Ask the agent to save pending changes now; it answers with SYNC_FLUSHED_EVENT. */
export const SYNC_FLUSH_EVENT = 'jt-sync-flush';
export const SYNC_FLUSHED_EVENT = 'jt-sync-flushed';

const readMeta = (): SyncMeta => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(META_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object') return { userId: parsed.userId ?? null, known: parsed.known ?? {}, dirty: parsed.dirty ?? {}, lastSync: parsed.lastSync ?? 0 };
  } catch { /* corrupted */ }
  return { userId: null, known: {}, dirty: {}, lastSync: 0 };
};
const writeMeta = (meta: SyncMeta) => { try { window.localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* full */ } };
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
 * the student comes back to the page or the network returns. When the student signs out, their personal
 * data is removed from this browser (it stays in the account).
 */
export function SyncAgent({ state, userId }: { state: ViewerState; userId: string | null }) {
  useEffect(() => {
    if (state === 'signed-out') {
      // A fresh sign-in starts its inactivity clock from zero.
      try { window.localStorage.removeItem(LAST_ACTIVE_KEY); } catch { /* storage blocked */ }
      const meta = readMeta();
      if (meta.userId) {
        // The JIIT portal session is theirs too: the next person must not open it.
        clearPortalSession();
        // Only what is safely in the account is removed; anything not yet
        // synced stays here rather than being lost.
        for (const item of SYNC_ITEMS) {
          if (!item.personal) continue;
          const known = meta.known[item.key];
          if (known && known.raw === get(item.key)) { set(item.key, null); announce(item.key); }
        }
        writeMeta({ userId: null, known: {}, dirty: {}, lastSync: 0 });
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
    let lastPull = 0;
    let current: Promise<void> | null = null;
    let meta = readMeta();

    // Someone else used this browser before: start from this student's own data.
    if (meta.userId && meta.userId !== userId) {
      clearPortalSession();
      for (const item of SYNC_ITEMS) if (item.personal) { set(item.key, null); announce(item.key); }
      meta = { userId, known: {}, dirty: {}, lastSync: 0 };
    }
    meta.userId = userId;
    writeMeta(meta);

    const save = async (keepalive: boolean) => {
      noteChanges(meta, SYNC_KEYS, get, Date.now());
      const { batches } = planPush(meta, SYNC_KEYS, get, Date.now(), SYNC_MAX_VALUE);
      writeMeta(meta);
      if (!batches.length) return;
      status('syncing');
      try {
        for (const items of batches) {
          const res = await fetch('/api/me/sync', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }), keepalive });
          if (!res.ok) throw new Error(String(res.status));
          markSaved(meta, items);
          meta.lastSync = Date.now();
          writeMeta(meta);
        }
        status('synced', meta.lastSync);
      } catch {
        // Unsaved changes keep their edit time and go up on the next try.
        writeMeta(meta);
        status('offline');
      }
    };
    /** One save at a time; resolves once everything changed before the call has been tried. */
    const push = async (keepalive = false) => {
      window.clearTimeout(pushTimer);
      while (current) await current;
      current = save(keepalive).finally(() => { current = null; });
      await current;
    };

    const pull = async () => {
      if (pulling) return;
      pulling = true;
      try {
        const res = await fetch('/api/me/sync', { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const { items } = (await res.json()) as { items: SyncChange[] };
        if (!alive) return;
        noteChanges(meta, SYNC_KEYS, get, Date.now());
        const remote = new Map(items.map(item => [item.key, item]));
        for (const { key } of SYNC_ITEMS) {
          const server = remote.get(key);
          if (!server) continue;
          const raw = get(key);
          const verdict = decide(meta, key, raw, server);
          if (verdict === 'take') {
            set(key, server.value);
            meta.known[key] = { raw: server.value, at: server.updatedAt };
            delete meta.dirty[key];
            announce(key);
          } else if (verdict === 'agree') {
            meta.known[key] = { raw, at: Math.max(localTime(meta, key, raw), server.updatedAt) };
            delete meta.dirty[key];
          }
        }
        lastPull = meta.lastSync = Date.now();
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
      if (noteChanges(meta, SYNC_KEYS, get, Date.now())) { writeMeta(meta); schedule(); }
    };
    const onPageHide = () => void push(true);
    // Saving does not count as checking: this device may be busy while another one changes something else.
    const onReturn = () => { if (Date.now() - lastPull > RECHECK_MS) void pull(); };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') void push(true);
      else onReturn();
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
    // Two windows side by side are both visible, so switching between them only moves the focus.
    window.addEventListener('focus', onReturn);
    window.addEventListener('online', onSyncNow);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      alive = false;
      window.clearInterval(poll);
      window.clearTimeout(pushTimer);
      for (const name of events) window.removeEventListener(name, changed);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener(SYNC_NOW_EVENT, onSyncNow);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('online', onSyncNow);
      window.removeEventListener(SYNC_FLUSH_EVENT, onFlush);
    };
  }, [state, userId]);

  return null;
}
