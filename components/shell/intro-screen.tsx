'use client';

import { useEffect, useState } from 'react';
import { Gear } from '@/components/ui/gear';
import { BrandCrest } from './brand-crest';

/**
 * The opening screen, once per visit: a brass lock turns, its bolts slide back
 * and two palace doors part to show the fort (about 1.7 seconds, any key skips it). The movement is
 * all CSS, so it plays on time even while the page is still starting, and taps
 * go through to the page.
 */
export function IntroScreen() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const skip = () => setGone(true);
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    const done = window.setTimeout(skip, 1800);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
      window.clearTimeout(done);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="intro-screen" aria-hidden="true">
      <div className="intro-leaf intro-leaf-l" />
      <div className="intro-leaf intro-leaf-r" />
      <span className="intro-bolt intro-bolt-l" />
      <span className="intro-bolt intro-bolt-r" />
      <div className="intro-lock"><Gear teeth={32} depth={4} hub={30} spokes={12} /></div>
      <div className="intro-seal">
        <BrandCrest size={84} />
        <p className="intro-title">JIIT Toppers</p>
        <span className="intro-rule" />
        <p className="intro-sub">Your college day, in one place</p>
      </div>
    </div>
  );
}
