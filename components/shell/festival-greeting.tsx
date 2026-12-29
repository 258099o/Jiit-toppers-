'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PartyPopper, X } from 'lucide-react';
import { eventForFestival } from '@/lib/calendar/events.mjs';
import { festivalWish, istYmd, previewedFestival } from '@/lib/calendar/festivals.mjs';
import { readWorldPrefs, useActiveFestival } from '@/lib/world/world-prefs';
import '@/components/world/festival-stage.css';

const SEEN_KEY = 'jiit-toppers:festival-greeted:v1';
/** Where the card floats over the page (wide screens) it leaves by itself after this long. */
const STAY_MS = 12000;
const FLOATS = '(min-width: 721px)';

function seen(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * On a festival day (by the JIIT and government holiday lists in
 * lib/calendar/festivals.mjs) a card wishes the student, once per festival
 * per year on this device, while the page behind is decorated. A preview from
 * Settings shows its card too; turning festival effects off hides the card.
 */
export function FestivalGreeting({ firstName }: { firstName: string | null }) {
  const festival = useActiveFestival();
  const [card, setCard] = useState<{ id: string; key: string; title: string; body: string } | null>(null);

  /** The student is pointing at it or has moved into it, so it stays. */
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!festival) return;
    const today = istYmd();
    const preview = previewedFestival(readWorldPrefs(), today) !== null;
    // Annual festivals share a key every year, so remember the year as well.
    const id = preview ? `preview:${festival.key}:${today}` : `${festival.key}:${today.slice(0, 4)}`;
    if (seen().includes(id)) return;
    // After the intro screen has gone.
    const timer = window.setTimeout(() => setCard({ id, key: festival.key, ...festivalWish(festival, firstName) }), preview ? 300 : 2600);
    return () => window.clearTimeout(timer);
  }, [festival, firstName]);

  const id = card?.id;
  const close = useCallback(() => {
    if (id) try { window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen().slice(-20), id])); } catch { /* storage blocked */ }
    setCard(null);
  }, [id]);
  useEffect(() => {
    if (!id || held || !window.matchMedia(FLOATS).matches) return;
    const timer = window.setTimeout(close, STAY_MS);
    return () => window.clearTimeout(timer);
  }, [id, held, close]);

  if (!card || card.key !== festival?.key) return null;
  const page = eventForFestival(card.key);
  return (
    <section className="festival-greeting" role="status" aria-live="polite" aria-label={card.title}
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <PartyPopper size={22} aria-hidden="true" className="festival-greeting-icon" />
      <div>
        <h2>{card.title}</h2>
        <p>{card.body}</p>
        {page && <p><Link href={`/events/${page.slug}`} onClick={close}>About {page.name}</Link></p>}
      </div>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close greeting" onClick={close}>
        <X size={14} aria-hidden="true" />
      </button>
    </section>
  );
}
