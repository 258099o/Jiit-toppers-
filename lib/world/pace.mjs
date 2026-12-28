/**
 * Decides when the 3D fort costs more than the page can spare. It watches two
 * things: how long the page's own thread spends on each picture, and how far
 * apart frames arrive (a slow graphics chip shows up only there). A few slow
 * frames, such as while another part of the page loads, are forgiven.
 */
export const DRAW_BUDGET_MS = 10;
export const FRAME_GAP_MS = 32;
/** A longer gap is a pause (a background tab, a page loading), not a frame rate. */
export const PAUSE_MS = 400;
export const SLOW_LIMIT = 12;

export function createPace() {
  let last = 0;
  let cost = 0;
  let score = 0;
  return {
    /** Time the page's thread spent on one picture. */
    drew(ms) { cost = ms; },
    /** The next frame does not follow on from the last one. */
    rest() { last = 0; },
    /** Call once per frame. True once the fort has been slow for long enough. */
    tooSlow(now) {
      const gap = last ? now - last : 0;
      last = now;
      if (!gap || gap > PAUSE_MS) { cost = 0; return false; }
      score = Math.max(0, score + (gap > FRAME_GAP_MS || cost > DRAW_BUDGET_MS ? 1 : -0.5));
      cost = 0;
      return score >= SLOW_LIMIT;
    },
  };
}
