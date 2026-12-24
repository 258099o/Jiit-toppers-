'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Cloud, HardDrive } from 'lucide-react';
import { SYNC_STATUS_EVENT } from './sync-agent';

function subscribe(callback: () => void) {
  window.addEventListener(SYNC_STATUS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(SYNC_STATUS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
function snapshot() {
  try {
    return Boolean(JSON.parse(window.localStorage.getItem('jt-sync-meta') ?? 'null')?.userId);
  } catch {
    return false;
  }
}

/** True while this browser keeps a signed-in student's tools in their account. */
export function useAccountSync() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

/** One line saying where a tool's data lives: the account, or only this browser. */
export function SavedWhere({ what = 'This' }: { what?: string }) {
  const synced = useAccountSync();
  return synced ? (
    <p className="saved-where small muted"><Cloud size={14} aria-hidden="true" /> {what} is saved to your account and shows on every device you sign in on.</p>
  ) : (
    <p className="saved-where small muted"><HardDrive size={14} aria-hidden="true" /> {what} is saved in this browser. <Link href="/sign-in">Sign in</Link> to keep it on every device.</p>
  );
}
