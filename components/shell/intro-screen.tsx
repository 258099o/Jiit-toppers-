'use client';

import { useEffect, useState } from 'react';
import { BrandCrest } from '@/components/shell/brand-crest';

/**
 * First-visit brand reveal: shows the crimson & gold JT shield once per
 * browser session (~520ms total) and stays non-blocking so taps never stall.
 */
export function IntroScreen() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const skip = () => setGone(true);
    window.addEventListener('keydown', skip, { once: true });
    const done = window.setTimeout(skip, 560);
    return () => {
      window.removeEventListener('keydown', skip);
      window.clearTimeout(done);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="intro-screen" aria-hidden="true" onClick={() => setGone(true)}>
      <div className="intro-aura" />
      <div className="intro-inner">
        <div className="intro-emblem">
          <span className="intro-orbit" />
          <BrandCrest className="intro-crest" />
        </div>
        <p className="intro-title">JIIT Toppers</p>
        <p className="intro-sub">Attendance · Timetable · Hackathons · Campus</p>
        <span className="intro-bar"><span /></span>
      </div>
    </div>
  );
}
