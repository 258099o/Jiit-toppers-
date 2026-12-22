'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { IDLE_KEY, LAST_ACTIVE_KEY, idleMinutes } from '@/lib/client/idle';
import { SYNC_FLUSH_EVENT, SYNC_FLUSHED_EVENT } from './sync-agent';

const WARN_MS = 60_000;

const lastActive = () => {
  try { return Number(window.localStorage.getItem(LAST_ACTIVE_KEY)) || Date.now(); } catch { return Date.now(); }
};

/**
 * Signs a student out after a stretch with no activity in any tab (1 hour by
 * default, set in Settings), with a minute's warning first. Their synced
 * data is saved to the account before signing out. Coming back to a tab
 * after the limit signs out straight away, which protects shared and lab
 * computers.
 */
export function IdleSignOut() {
  const [warning, setWarning] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    let lastWrite = 0;
    const touch = () => {
      const now = Date.now();
      if (now - lastWrite < 15_000) return;
      lastWrite = now;
      try { window.localStorage.setItem(LAST_ACTIVE_KEY, String(now)); } catch { /* storage blocked */ }
    };

    const signOut = () => {
      if (leaving.current) return;
      leaving.current = true;
      const submit = () => formRef.current?.submit();
      const done = window.setTimeout(submit, 3000);
      window.addEventListener(SYNC_FLUSHED_EVENT, () => { window.clearTimeout(done); submit(); }, { once: true });
      window.dispatchEvent(new Event(SYNC_FLUSH_EVENT));
    };

    const check = () => {
      const minutes = idleMinutes();
      if (!minutes) { setWarning(null); return; }
      const left = lastActive() + minutes * 60_000 - Date.now();
      if (left <= 0) signOut();
      else if (left <= WARN_MS) setWarning(Math.ceil(left / 1000));
      else setWarning(null);
    };

    // A tab reopened long after the last activity signs out at once.
    check();
    touch();
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'visibilitychange'] as const;
    const onActivity = () => { if (document.visibilityState === 'visible') { touch(); } };
    for (const name of events) window.addEventListener(name, onActivity, { passive: true });
    const timer = window.setInterval(check, 1000);
    const onStorage = (event: StorageEvent) => { if (event.key === LAST_ACTIVE_KEY || event.key === IDLE_KEY) check(); };
    window.addEventListener('storage', onStorage);
    return () => {
      for (const name of events) window.removeEventListener(name, onActivity);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, []);

  const stay = () => {
    try { window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* storage blocked */ }
    setWarning(null);
  };

  return (
    <>
      <form ref={formRef} action="/auth/sign-out" method="post" hidden>
        <input type="hidden" name="reason" value="idle" />
      </form>
      <Dialog
        open={warning !== null}
        onClose={stay}
        title="Still there?"
        description={`You'll be signed out in ${warning ?? 0} seconds because nothing happened for a while. Your timetable and plans are saved to your account.`}
        footer={
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-soft" onClick={() => formRef.current?.submit()}>Sign out now</button>
            <button type="button" className="btn btn-brand" onClick={stay}>Stay signed in</button>
          </div>
        }
      >
        <p className="small muted" style={{ margin: 0 }}>Change this in Settings, under Sync.</p>
      </Dialog>
    </>
  );
}
