'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { activeFestival, istYmd } from '@/lib/calendar/festivals.mjs';
import { lowPowerDevice, rememberSlow } from '@/lib/world/device';
import { JIIT_NOIDA, moonPosition, phaseFor, solarAzimuth, solarElevation, type Weather } from '@/lib/world/sky.mjs';
import { stationFor } from '@/lib/world/stations';
import { usePhoneViewport } from '@/lib/world/use-phone-viewport';
import { fetchCampusWeather, readWorldPrefs, subscribeWorldPrefs, useActiveFestival } from '@/lib/world/world-prefs';
import { startFort, type Fort } from './fort-host';
import type { SkyState } from './fort-world';

/** The 2D festival effects, fetched only when there is a festival to show. */
const FestivalLayer = dynamic(() => import('./festival-layer').then(m => m.FestivalLayer), { ssr: false });

/**
 * What the sky should show now: the sun, moon, and stars always follow the real
 * day/night cycle over JIIT Noida regardless of whether the foreground UI theme
 * is set to Light (creamish) or Dark.
 */
function skyNow(liveWeather: Weather | null): SkyState {
  const now = Date.now();
  const prefs = readWorldPrefs();
  const elevation = solarElevation(now, JIIT_NOIDA.lat, JIIT_NOIDA.lon);
  const festival = activeFestival(prefs, istYmd(now))?.look ?? null;
  return {
    mode: 'live',
    elevation,
    azimuth: solarAzimuth(now, JIIT_NOIDA.lat, JIIT_NOIDA.lon),
    moon: moonPosition(now, JIIT_NOIDA.lat, JIIT_NOIDA.lon),
    weather: prefs.weather === 'live' ? (liveWeather ?? 'clear') : prefs.weather,
    festival,
  };
}

/**
 * Tells the page how dark the sky behind it is (day, twilight or night) and
 * stamps any active festival look independently of the foreground theme.
 */
function markSky(sky: SkyState) {
  const phase = sky.mode === 'day' ? 'day' : sky.mode === 'night' ? 'night' : phaseFor(sky.elevation);
  if (document.documentElement.dataset.sky !== phase) document.documentElement.dataset.sky = phase;
  const festival = sky.festival ?? '';
  if ((document.documentElement.dataset.festival ?? '') !== festival) document.documentElement.dataset.festival = festival;
}

/**
 * The 3D fort behind every page. three.js and the scene code are fetched
 * only after the page is interactive and idle, so they never delay the first
 * paint, and run in a worker where the browser allows it (see fort-host.ts).
 * The painted sky shows until the fort is ready, and stays without WebGL (or
 * with Save-Data on).
 */
export function WorldBackground() {
  const pathname = usePathname() ?? '/';
  const isPhone = usePhoneViewport();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<Fort | null>(null);
  const stationRef = useRef(stationFor(pathname));
  const [ready, setReady] = useState(false);
  /** The 3D fort is moving, so it shows the festival itself. */
  const [moving, setMoving] = useState(false);
  const festival = useActiveFestival();
  const station = stationFor(pathname);
  const worldReady = ready && !isPhone;
  const worldMoving = moving && !isPhone;

  useEffect(() => {
    stationRef.current = station;
    worldRef.current?.setStation(station);
  }, [station]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (isPhone || connection?.saveData || document.documentElement.classList.contains('lite')) {
      // Mobile phones, Save-Data, and Lite mode keep a crisp painted sky without heavy 3D overhead.
      const mark = () => { if (!document.hidden) markSky(skyNow(null)); };
      mark();
      const timer = window.setInterval(mark, 60000);
      const stop = subscribeWorldPrefs(mark);
      document.addEventListener('visibilitychange', mark);
      return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', mark);
        stop();
      };
    }

    let cancelled = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let liveWeather: Weather | null = null;
    const lowPower = lowPowerDevice();
    let tooSlow = false;
    const isStill = () => motion.matches || lowPower || tooSlow;
    const refresh = () => {
      const sky = skyNow(liveWeather);
      markSky(sky);
      worldRef.current?.setSky(sky);
    };
    markSky(skyNow(liveWeather));
    const loadWeather = () => {
      if (readWorldPrefs().weather !== 'live' || document.hidden) return;
      void fetchCampusWeather().then(data => {
        if (cancelled || !data) return;
        liveWeather = data.weather;
        refresh();
      });
    };

    const start = () => {
      if (cancelled) return;
      worldRef.current = startFort({ stage, sky: skyNow(liveWeather), still: isStill(), station: stationRef.current, lowPower, life: readWorldPrefs().life === 'on', onReady: () => { setReady(true); setMoving(!isStill()); }, onTooSlow: () => { tooSlow = true; rememberSlow(); setMoving(false); refresh(); } });
      loadWeather();
    };
    const idleDelay = lowPower ? 1400 : 350;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, idleDelay));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(start, { timeout: lowPower ? 3600 : 2500 });

    const onMotion = () => {
      worldRef.current?.setStill(isStill());
      setMoving(Boolean(worldRef.current) && !isStill());
      refresh();
    };
    motion.addEventListener('change', onMotion);
    const unsubscribe = subscribeWorldPrefs(() => {
      worldRef.current?.setLife(readWorldPrefs().life === 'on');
      refresh();
      loadWeather();
    });
    // Pause periodic work in background tabs; refresh once when the tab returns.
    const onVisibility = () => {
      if (document.hidden) return;
      refresh();
      loadWeather();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const minute = window.setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    const quarter = window.setInterval(loadWeather, 15 * 60000);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(minute);
      window.clearInterval(quarter);
      cancelled = true;
      cancelIdle(handle);
      motion.removeEventListener('change', onMotion);
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, [isPhone]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (isPhone || motionQuery.matches) {
      stage.style.transform = '';
      return;
    }
    const BASE_SCALE = 1.075;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const applyTransform = (x: number, y: number) => {
      stage.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${BASE_SCALE})`;
    };
    // Pre-apply the zoom margin so the first pointer move never causes a sudden scale pop.
    applyTransform(0, 0);
    const step = () => {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      if (Math.abs(tx - cx) < 0.05 && Math.abs(ty - cy) < 0.05) {
        cx = tx;
        cy = ty;
        raf = 0;
      } else {
        raf = window.requestAnimationFrame(step);
      }
      applyTransform(cx, cy);
    };
    const startLoop = () => {
      if (!raf) raf = window.requestAnimationFrame(step);
    };
    const updateFromClient = (clientX: number, clientY: number) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (clientX / w) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (clientY / h) * 2 - 1));
      // Keep translate bounds strictly within the scale(1.075) bleed margin across all aspect ratios.
      const maxX = worldMoving ? Math.min(28, w * 0.022) : Math.min(44, w * 0.034);
      const maxY = worldMoving ? Math.min(18, h * 0.022) : Math.min(28, h * 0.034);
      tx = -nx * maxX;
      ty = -ny * maxY;
      startLoop();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      updateFromClient(e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      startLoop();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      stage.style.transform = '';
    };
  }, [worldMoving, isPhone]);

  return (
    <div className="world" data-ready={worldReady || undefined} data-station={station} aria-hidden="true">
      {/* The canvas is put in here by fort-host.ts: a canvas handed to a worker cannot be reused. */}
      <div ref={stageRef} className="world-stage" />
      <div className="world-veil" />
      {!isPhone && festival && !(worldReady && worldMoving) && <FestivalLayer look={festival.look} />}
    </div>
  );
}
