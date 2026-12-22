'use client';

import { useEffect, useState } from 'react';

/**
 * The starting screen: the fort gates open onto JIIT Toppers, once per visit.
 * It is decorative (hidden from screen readers), takes about 1.6 s, hides
 * itself with CSS even before scripts load, and is skipped by a click, a key,
 * a later page load in the same session, or a reduced-motion preference.
 */
export function IntroScreen() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const skip = () => setGone(true);
    window.addEventListener('keydown', skip, { once: true });
    const done = window.setTimeout(skip, 2200);
    return () => { window.removeEventListener('keydown', skip); window.clearTimeout(done); };
  }, []);
  if (gone) return null;
  return (
    <div className="intro-screen" aria-hidden="true" onClick={() => setGone(true)}>
      <div className="intro-inner">
        <svg viewBox="-80 -100 160 104" className="intro-gate">
          <rect x="-76" y="-92" width="28" height="92" className="fp-stone" />
          <rect x="48" y="-92" width="28" height="92" className="fp-stone" />
          <path d="M-76 -92v-8h8v8h6v-8h8v8h6v-8h0" className="fp-stone" />
          <rect x="-48" y="-74" width="96" height="74" className="fp-stone-2" />
          <path d="M-30 0V-38Q-30 -62 0 -66Q30 -62 30 -38V0Z" className="fp-window intro-light" />
          <path d="M-30 0V-38Q-30 -62 0 -66V0Z" className="fp-indigo intro-door intro-door-l" />
          <path d="M30 0V-38Q30 -62 0 -66V0Z" className="fp-indigo intro-door intro-door-r" />
        </svg>
        <p className="intro-title">JIIT Toppers</p>
        <p className="intro-sub">Your JIIT day, in one place</p>
        <span className="intro-bar"><span /></span>
      </div>
    </div>
  );
}
