'use client';

import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
  const id = window.setInterval(callback, 30_000);
  return () => window.clearInterval(id);
}
const minuteNow = () => Math.floor(Date.now() / 60_000);

/** Live "3d 4h" countdown. Renders nothing on the server to avoid clock mismatches. */
export function Countdown({ to }: { to: string }) {
  const minute = useSyncExternalStore(subscribe, minuteNow, () => null);
  if (minute === null) return <span className="countdown-chip" aria-hidden="true">…</span>;
  const diff = Math.floor(new Date(to).getTime() / 60_000) - minute;
  if (diff <= 0) return <span className="countdown-chip is-urgent">Now</span>;
  const days = Math.floor(diff / 1440);
  const hours = Math.floor((diff % 1440) / 60);
  const label = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${diff % 60}m` : `${diff}m`;
  return <span className={`countdown-chip ${days < 3 ? 'is-urgent' : ''}`} aria-label={`Starts in ${label}`}>{label}</span>;
}
