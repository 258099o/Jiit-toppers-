import { JIIT_NOIDA, phaseFor, solarElevation } from '../world/sky.mjs';

export const THEME_STORAGE_KEY = 'jt-theme';
export const THEME_PREFERENCES = /** @type {const} */ (['light', 'dark']);

/** Old auto/system settings and missing values fall back to manual Light. */
export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : 'light';
}

/**
 * Set the foreground theme and independently initialize the campus sky before
 * first paint. The sky never reads the saved colour preference.
 */
export const themeInitScript =
  `(function(){var d=document.documentElement.dataset;try{` +
  `d.theme=(${normalizeTheme.toString()})(localStorage.getItem('${THEME_STORAGE_KEY}'));` +
  `}catch(e){d.theme='light';}` +
  `d.sky=(${phaseFor.toString()})((${solarElevation.toString()})(Date.now(),${JIIT_NOIDA.lat},${JIIT_NOIDA.lon}));})();`;
