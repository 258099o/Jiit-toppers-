'use client';

/**
 * Focus mode hides the 3D fort, Topper and effects so only the page is left.
 * Reading mode adds larger, wider-spaced text on top of that. Both are per
 * device and applied before first paint by the init script.
 */
export const DISPLAY_MODES = { calm: 'jt-calm', reading: 'jt-reading' } as const;
export type DisplayMode = keyof typeof DISPLAY_MODES;
export const DISPLAY_EVENT = 'jt-display-mode';

export function isModeOn(mode: DisplayMode) {
  return document.documentElement.classList.contains(mode);
}

export function setMode(mode: DisplayMode, on: boolean) {
  document.documentElement.classList.toggle(mode, on);
  try {
    if (on) window.localStorage.setItem(DISPLAY_MODES[mode], '1');
    else window.localStorage.removeItem(DISPLAY_MODES[mode]);
  } catch { /* storage blocked: applies to this page only */ }
  window.dispatchEvent(new Event(DISPLAY_EVENT));
}

export function toggleMode(mode: DisplayMode) {
  const on = !isModeOn(mode);
  setMode(mode, on);
  return on;
}
