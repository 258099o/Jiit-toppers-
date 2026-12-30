'use client';

import { useEffect } from 'react';

/**
 * A warm glow that follows a mouse pointer across whichever card it is over.
 * One passive listener for the whole page; it only writes two CSS variables
 * and a class, so the glow itself is plain CSS (`.card::after`). Touch input
 * and pens are ignored.
 */
export function Torchlight() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches || document.documentElement.classList.contains('lite')) return;
    let lit: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;

    const apply = () => {
      frame = 0;
      if (!last) return;
      const card = (last.target instanceof Element ? last.target.closest<HTMLElement>('.card, .tb-card, .reactor3d-card, .launch-stage') : null);
      if (card !== lit) {
        lit?.classList.remove('is-lit');
        lit = card;
        lit?.classList.add('is-lit');
      }
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${last.clientX - rect.left}px`);
        card.style.setProperty('--my', `${last.clientY - rect.top}px`);
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => { lit?.classList.remove('is-lit'); lit = null; };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
      onLeave();
    };
  }, []);
  return null;
}
