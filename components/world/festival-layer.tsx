'use client';

import { useEffect, useRef } from 'react';
import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import { lowPowerDevice } from '@/lib/world/device';
import { startFestivalCanvas } from './festival-canvas';
import './festival-layer.css';

/**
 * The festival behind the page in 2D: snow, kites, lamps and so on. Mounted by
 * WorldBackground only while a festival is on and the 3D fort is not moving, so
 * the same thing is never drawn twice. It sits behind every card, takes no
 * clicks and is hidden from screen readers.
 *
 * With `panel` it fills the panel it is in instead, behind the panel's text and
 * faded in the middle where the text is. The home screen uses that, since its
 * panel covers most of the page and the fort with it. A panel
 * follows the theme, not the sky, because its own surface is what shows;
 * `night` says so outright for a panel that is always dark.
 */
export function FestivalLayer({ look, panel = false, night }: { look: FestivalLook; panel?: boolean; night?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const root = document.documentElement;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Lamps, stars and fireworks belong to the dark: follow the sky, as the fort does.
    const isNight = () => night ?? (panel ? root.dataset.theme === 'dark' : root.dataset.sky === 'night' || root.dataset.sky === 'twilight');
    const floor = () => {
      const owl = canvas.parentElement?.querySelector('.stage-owl-btn');
      return owl ? owl.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top : null;
    };
    const effect = startFestivalCanvas(canvas, { look, night: isNight(), still: motion.matches, panel, floor, low: lowPowerDevice() || root.classList.contains('lite') });
    let offScreen = false;
    const follow = () => {
      effect.setNight(isNight());
      effect.setPaused(offScreen || root.classList.contains('calm'));
    };
    follow();
    const observer = new MutationObserver(follow);
    observer.observe(root, { attributes: true, attributeFilter: ['data-sky', 'data-theme', 'class'] });
    // The home panel scrolls away; nothing is drawn while it is out of sight.
    const sight = new IntersectionObserver(entries => { offScreen = !entries[entries.length - 1].isIntersecting; follow(); });
    sight.observe(canvas);
    const onMotion = () => effect.setStill(motion.matches);
    motion.addEventListener('change', onMotion);
    return () => {
      observer.disconnect();
      sight.disconnect();
      motion.removeEventListener('change', onMotion);
      effect.dispose();
    };
  }, [look, panel, night]);

  return <canvas ref={canvasRef} className={panel ? 'festival-canvas is-panel' : 'festival-canvas'} data-look={look} aria-hidden="true" />;
}
