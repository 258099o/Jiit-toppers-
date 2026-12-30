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

/** How long the page's frames are timed at a stretch, and the wait between stretches. */
export const WATCH_MS = 1500;
export const WATCH_REST_MS = 4000;

/**
 * Times the page's own frames while the fort is drawn on another thread. The
 * two share one graphics chip, so the fort can run well and still slow the page
 * down, which only the page can see. It samples now and then rather than all
 * the time, since asking for every frame costs battery; `look` starts a sample
 * at once (the reader is scrolling, when a slow page is felt most).
 *
 * @param {{ onSlow: () => void, frame: (cb: (now: number) => void) => number, cancelFrame: (id: number) => void, later: (cb: () => void, ms: number) => number, cancelLater: (id: number) => void }} io
 */
export function createPageWatch({ onSlow, frame, cancelFrame, later, cancelLater }) {
  const pace = createPace();
  let on = false;
  let frameId = 0;
  let restId = 0;
  let until = 0;
  const step = now => {
    frameId = 0;
    if (!on) return;
    until ||= now + WATCH_MS;
    if (pace.tooSlow(now)) { stop(); onSlow(); return; }
    if (now < until) frameId = frame(step);
    else restId = later(sample, WATCH_REST_MS);
  };
  function sample() {
    cancelLater(restId);
    restId = 0;
    until = 0;
    pace.rest();
    frameId = frame(step);
  }
  function stop() {
    on = false;
    if (frameId) cancelFrame(frameId);
    if (restId) cancelLater(restId);
    frameId = 0;
    restId = 0;
  }
  return {
    start() { if (!on) { on = true; sample(); } },
    look() { if (on && !frameId) sample(); },
    stop,
  };
}
