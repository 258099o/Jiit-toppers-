import { JIIT_NOIDA, NIGHT_BELOW, solarElevation } from '../world/sky.mjs';

export const THEME_STORAGE_KEY = 'jt-theme';
export const THEME_PREFERENCES = /** @type {const} */ (['auto', 'light', 'dark', 'system']);

/** Is it night at JIIT right now (the sun well below the horizon)? */
export function isNightAtJiit(ms = Date.now()) {
  return solarElevation(ms, JIIT_NOIDA.lat, JIIT_NOIDA.lon) < NIGHT_BELOW;
}

/**
 * Inline, render-blocking script that applies the saved theme before first
 * paint so there is no light/dark flash. "auto" (the default) follows
 * sunrise and sunset at JIIT Noida. Static and free of user input.
 */
export const themeInitScript =
  `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}')||'auto';var d;` +
  `if(p==='dark')d=true;else if(p==='light')d=false;else if(p==='system')d=window.matchMedia('(prefers-color-scheme: dark)').matches;` +
  `else d=(${solarElevation.toString()})(Date.now(),${JIIT_NOIDA.lat},${JIIT_NOIDA.lon})<${NIGHT_BELOW};` +
  `document.documentElement.dataset.theme=d?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;
