/** Set for the rest of the visit once this device proved too slow to animate the fort. */
const SLOW_KEY = 'jt-world-slow';
const knownSlow = () => { try { return window.sessionStorage.getItem(SLOW_KEY) === '1'; } catch { return false; } };
export const rememberSlow = () => { try { window.sessionStorage.setItem(SLOW_KEY, '1'); } catch { /* storage blocked */ } };

/** Phones and modest laptops: fewer particles, and a still 3D fort. */
export function lowPowerDevice() {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return (navigator.hardwareConcurrency ?? 8) <= 4 || memory <= 4 || window.matchMedia('(max-width: 720px)').matches || knownSlow();
}
