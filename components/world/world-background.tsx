'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { stationFor } from '@/lib/world/stations';
import type { FortWorld } from './fort-world';

/**
 * The 3D fort behind every page. three.js and the scene code are fetched
 * only after the page is interactive and idle, so they never delay the first
 * paint. Without WebGL (or with Save-Data on) the painted sky stays instead.
 */
export function WorldBackground() {
  const pathname = usePathname() ?? '/';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<FortWorld | null>(null);
  const stationRef = useRef(stationFor(pathname));
  const [ready, setReady] = useState(false);
  const station = stationFor(pathname);

  useEffect(() => {
    stationRef.current = station;
    worldRef.current?.setStation(station);
  }, [station]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    const probe = document.createElement('canvas');
    if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return;

    let cancelled = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isDark = () => document.documentElement.dataset.theme === 'dark';
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || window.matchMedia('(max-width: 720px)').matches;

    const start = async () => {
      const { createFortWorld } = await import('./fort-world');
      if (cancelled) return;
      try {
        worldRef.current = createFortWorld({ canvas, dark: isDark(), still: motion.matches, station: stationRef.current, lowPower });
        setReady(true);
      } catch {
        worldRef.current = null;
      }
    };
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => { void start(); }, { timeout: 2500 });

    const themeObserver = new MutationObserver(() => worldRef.current?.setDark(isDark()));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const onMotion = () => worldRef.current?.setStill(motion.matches);
    motion.addEventListener('change', onMotion);

    return () => {
      cancelled = true;
      cancelIdle(handle);
      themeObserver.disconnect();
      motion.removeEventListener('change', onMotion);
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  return (
    <div className="world" data-ready={ready || undefined} data-station={station} aria-hidden="true">
      <canvas ref={canvasRef} className="world-canvas" />
      <div className="world-veil" />
    </div>
  );
}
