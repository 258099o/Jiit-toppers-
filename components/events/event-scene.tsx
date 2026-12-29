'use client';

import { useSyncExternalStore } from 'react';
import { Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';
import { istYmd, previewedFestival, type FestivalLook } from '@/lib/calendar/festivals.mjs';
import { subscribeWorldPrefs, useWorldPrefs } from '@/lib/world/world-prefs';

const FestivalLayer = dynamic(() => import('@/components/world/festival-layer').then(m => m.FestivalLayer), { ssr: false });

/** The moving picture behind an event's banner. */
export function EventScene({ look, night }: { look: FestivalLook; night: boolean }) {
  return <FestivalLayer look={look} panel night={night || undefined} />;
}

/** Dresses the whole site in this festival until midnight, on this device only. */
export function TryLook({ festivalKey }: { festivalKey: string }) {
  const [prefs, setPrefs] = useWorldPrefs();
  const today = useSyncExternalStore(subscribeWorldPrefs, () => istYmd(), () => null);
  const on = today !== null && previewedFestival(prefs, today)?.key === festivalKey;
  return (
    <button
      type="button"
      className="btn"
      aria-pressed={on}
      onClick={() => setPrefs({ ...prefs, ...(on ? { festival: 'auto', previewDay: null } : { festival: festivalKey, previewDay: istYmd() }) })}
    >
      <Sparkles size={15} aria-hidden="true" /> {on ? 'Stop decorating the site' : 'Decorate the site today'}
    </button>
  );
}
