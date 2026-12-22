'use client';

import { useRef, type ReactNode } from 'react';

/** Wraps a card so it tilts toward the pointer. Still under reduced motion or touch. */
export function Tilt({ children, className = '', max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = '';
    delete el.dataset.active;
  };
  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      style={{ position: 'relative', height: '100%' }}
      onPointerMove={event => {
        const el = ref.current;
        if (!el || event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const box = el.getBoundingClientRect();
        const px = (event.clientX - box.left) / box.width;
        const py = (event.clientY - box.top) / box.height;
        el.dataset.active = '';
        el.style.transform = `perspective(900px) rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg) translateZ(0)`;
        el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      }}
      onPointerLeave={reset}
    >
      {children}
    </div>
  );
}
