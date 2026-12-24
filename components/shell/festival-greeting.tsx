'use client';

import { useEffect, useState } from 'react';
import { PartyPopper, X } from 'lucide-react';
import { festivalOn, festivalWish, istYmd } from '@/lib/calendar/festivals.mjs';

const SEEN_KEY = 'jiit-toppers:festival-greeted:v1';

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
 * per year on this device, while the fort behind the page is decorated.
 */
export function FestivalGreeting({ firstName }: { firstName: string | null }) {
  const [card, setCard] = useState<{ id: string; title: string; body: string } | null>(null);

  useEffect(() => {
    const today = istYmd();
    const festival = festivalOn(today);
    if (!festival) return;
    // Annual festivals share a key every year, so remember the year as well.
    const id = `${festival.key}:${today.slice(0, 4)}`;
    if (seen().includes(id)) return;
    // After the intro screen has gone.
    const timer = window.setTimeout(() => setCard({ id, ...festivalWish(festival, firstName) }), 2600);
    return () => window.clearTimeout(timer);
  }, [firstName]);

  if (!card) return null;
  const close = () => {
    try { window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen().slice(-20), card.id])); } catch { /* storage blocked */ }
    setCard(null);
  };
  return (
    <section className="festival-greeting" role="status" aria-live="polite" aria-label={card.title}>
      <PartyPopper size={22} aria-hidden="true" className="festival-greeting-icon" />
      <div>
        <h2>{card.title}</h2>
        <p>{card.body}</p>
      </div>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close greeting" onClick={close}>
        <X size={14} aria-hidden="true" />
      </button>
    </section>
  );
}
