'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { activeFestival, istYmd } from '@/lib/calendar/festivals.mjs';
import { lowPowerDevice, rememberSlow } from '@/lib/world/device';
import { JIIT_NOIDA, moonPosition, phaseFor, solarAzimuth, solarElevation, type Weather } from '@/lib/world/sky.mjs';
import { stationFor } from '@/lib/world/stations';
import { fetchCampusWeather, readWorldPrefs, subscribeWorldPrefs, useActiveFestival } from '@/lib/world/world-prefs';
import type { FortWorld, SkyState } from './fort-world';
import type { FestivalScene } from './life';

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
 * stamps any active festival look so UI surfaces match the atmosphere cleanly.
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
 * paint. Without WebGL (or with Save-Data on) the painted sky stays instead.
 */
export function WorldBackground() {
  const pathname = usePathname() ?? '/';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<FortWorld | null>(null);
  const stationRef = useRef(stationFor(pathname));
  const [ready, setReady] = useState(false);
  /** The 3D fort is moving, so it shows the festival itself. */
  const [moving, setMoving] = useState(false);
  const festival = useActiveFestival();
  const station = stationFor(pathname);

  useEffect(() => {
    stationRef.current = station;
    worldRef.current?.setStation(station);
  }, [station]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || document.documentElement.classList.contains('lite')) {
      // No fort here, but the painted sky and the 2D festival layer still follow the time of day.
      const mark = () => { if (!document.hidden) markSky(skyNow(null)); };
      mark();
      const timer = window.setInterval(mark, 60000);
      const stop = subscribeWorldPrefs(mark);
      return () => { window.clearInterval(timer); stop(); };
    }

    let cancelled = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let liveWeather: Weather | null = null;
    const lowPower = lowPowerDevice();
    let tooSlow = false;
    const isStill = () => motion.matches || lowPower || tooSlow;
    let build: FestivalScene['build'] | null = null;
    /** The sky with its festival, once the code that builds festivals has arrived. */
    const skyWithFestival = (): SkyState => {
      const sky = skyNow(liveWeather);
      if (!sky.festival) return sky;
      return build ? { ...sky, festivalScene: { build, still: isStill() } } : { ...sky, festival: null };
    };
    const refresh = () => { markSky(skyNow(liveWeather)); worldRef.current?.setSky(skyWithFestival()); };
    const loadFestival = async () => {
      if (build || !skyNow(liveWeather).festival) return;
      try { build = (await import('./festival-scenes')).buildFestivalScene; } catch { return; /* offline: the fort stays plain */ }
      if (!cancelled) refresh();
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

    const start = async () => {
      const [{ createFortWorld }] = await Promise.all([import('./fort-world'), loadFestival()]);
      if (cancelled) return;
      try {
        worldRef.current = createFortWorld({ canvas, sky: skyWithFestival(), still: isStill(), station: stationRef.current, lowPower, life: readWorldPrefs().life === 'on', onReady: () => { setReady(true); setMoving(!isStill()); }, onTooSlow: () => { tooSlow = true; rememberSlow(); setMoving(false); refresh(); } });
        loadWeather();
      } catch {
        worldRef.current = null;
      }
    };
    const idleDelay = lowPower ? 1400 : 350;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, idleDelay));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => { void start(); }, { timeout: lowPower ? 3600 : 2500 });

    const onMotion = () => {
      worldRef.current?.setStill(isStill());
      setMoving(Boolean(worldRef.current) && !isStill());
      refresh();
    };
    motion.addEventListener('change', onMotion);
    const unsubscribe = subscribeWorldPrefs(() => {
      worldRef.current?.setLife(readWorldPrefs().life === 'on');
      refresh();
      void loadFestival();
      loadWeather();
    });
    // Pause periodic work in background tabs; refresh once when the tab returns.
    const onVisibility = () => {
      if (document.hidden) return;
      refresh();
      loadWeather();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const minute = window.setInterval(() => { if (!document.hidden) { refresh(); void loadFestival(); } }, 60000);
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
  }, []);

  return (
    <div className="world" data-ready={ready || undefined} data-station={station} aria-hidden="true">
      <canvas ref={canvasRef} className="world-canvas" />
      <div className="world-veil" />
      {festival && !(ready && moving) && <FestivalLayer look={festival.look} />}
    </div>
  );
}
