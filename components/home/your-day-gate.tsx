'use client';

import { useSyncExternalStore } from 'react';
import { YourDay } from '@/components/home/your-day';

const KEYS = ['jiit-toppers:timetable:v1', 'jiit-toppers:exam-events:v1', 'jiit-toppers:portal-sync-at:v1'];
const subscribe = (cb: () => void) => { window.addEventListener('storage', cb); window.addEventListener('jiit-local-storage-change', cb); return () => { window.removeEventListener('storage', cb); window.removeEventListener('jiit-local-storage-change', cb); }; };
const hasData = () => KEYS.some(k => { try { const v = window.localStorage.getItem(k); return Boolean(v && v !== '[]' && v !== 'null'); } catch { return false; } });

/** "Your day" for anyone with something to show: signed in, or with a timetable, exams or My JIIT on this device. */
export function YourDayGate({ signedIn }: { signedIn: boolean }) {
  const show = useSyncExternalStore(subscribe, hasData, () => false);
  return signedIn || show ? <YourDay /> : null;
}
