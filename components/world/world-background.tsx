'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { festivalOn, istYmd } from '@/lib/calendar/festivals.mjs';
import { JIIT_NOIDA, moonPosition, phaseFor, solarAzimuth, solarElevation, type Weather } from '@/lib/world/sky.mjs';
import { stationFor } from '@/lib/world/stations';
import { fetchCampusWeather, readWorldPrefs, subscribeWorldPrefs } from '@/lib/world/world-prefs';
import { startFort, type Fort } from './fort-host';
import type { SkyState } from './fort-world';

/** Set for the rest of the visit once this device proved too slow to animate the fort. */
const SLOW_KEY = 'jt-world-slow';
const knownSlow = () => { try { return window.sessionStorage.getItem(SLOW_KEY) === '1'; } catch { return false; } };
const rememberSlow = () => { try { window.sessionStorage.setItem(SLOW_KEY, '1'); } catch { /* storage blocked */ } };

/**
 * What the sky should show now: the sun, moon, and stars always follow the real
 * day/night cycle over JIIT Noida regardless of whether the foreground UI theme
 * is set to Light (creamish) or Dark.
 */
function skyNow(liveWeather: Weather | null): SkyState {
  const now = Date.now();
  const prefs = readWorldPrefs();
  const elevation = solarElevation(now, JIIT_NOIDA.lat, JIIT_NOIDA.lon);
  const festival = festivalOn(istYmd(now))?.look ?? null;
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
 * paint, and run in a worker where the browser allows it (see fort-host.ts).
 * The painted sky shows until the fort is ready, and stays without WebGL (or
 * with Save-Data on).
 */
export function WorldBackground() {
  const pathname = usePathname() ?? '/';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<Fort | null>(null);
  const stationRef = useRef(stationFor(pathname));
  const [ready, setReady] = useState(false);
  const station = stationFor(pathname);

  useEffect(() => {
    stationRef.current = station;
    worldRef.current?.setStation(station);
  }, [station]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || document.documentElement.classList.contains('lite')) return;

    let cancelled = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let liveWeather: Weather | null = null;
    const refresh = () => { const sky = skyNow(liveWeather); markSky(sky); worldRef.current?.setSky(sky); };
    markSky(skyNow(liveWeather));
    const loadWeather = () => {
      if (readWorldPrefs().weather !== 'live' || document.hidden) return;
      void fetchCampusWeather().then(data => {
        if (cancelled || !data) return;
        liveWeather = data.weather;
        refresh();
      });
    };
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || memory <= 4 || window.matchMedia('(max-width: 720px)').matches || knownSlow();
    let tooSlow = false;

    const start = () => {
      if (cancelled) return;
      worldRef.current = startFort({ stage, sky: skyNow(liveWeather), still: motion.matches || lowPower, station: stationRef.current, lowPower, life: readWorldPrefs().life === 'on', onReady: () => setReady(true), onTooSlow: () => { tooSlow = true; rememberSlow(); } });
      loadWeather();
    };
    const idleDelay = lowPower ? 1400 : 350;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, idleDelay));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(start, { timeout: lowPower ? 3600 : 2500 });

    const onMotion = () => worldRef.current?.setStill(motion.matches || lowPower || tooSlow);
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
  }, []);

  return (
    <div className="world" data-ready={ready || undefined} data-station={station} aria-hidden="true">
      {/* The canvas is put in here by fort-host.ts: a canvas handed to a worker cannot be reused. */}
      <div ref={stageRef} />
      <div className="world-veil" />
    </div>
  );
}
