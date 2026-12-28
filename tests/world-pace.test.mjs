import assert from 'node:assert/strict';
import test from 'node:test';
import { createPace, createPageWatch, WATCH_MS } from '../lib/world/pace.mjs';

/** Runs frames and says after how many the fort gave up (0 = never). */
function run(frames, { gap, cost }) {
  const pace = createPace();
  let now = 1000;
  for (let i = 1; i <= frames; i += 1) {
    if (pace.tooSlow(now)) return i;
    pace.drew(typeof cost === 'function' ? cost(i) : cost);
    now += typeof gap === 'function' ? gap(i) : gap;
  }
  return 0;
}

test('a smooth device keeps the moving fort', () => {
  assert.equal(run(5000, { gap: 16.7, cost: 4 }), 0);
});

test('a slow processor or a slow graphics chip gets a still picture within a second or so', () => {
  assert.ok(run(100, { gap: 20, cost: 25 }) <= 20);
  assert.ok(run(100, { gap: 50, cost: 2 }) <= 20);
});

test('a short stutter and a pause in the background are forgiven', () => {
  assert.equal(run(3000, { gap: i => (i % 60 < 6 ? 60 : 16.7), cost: 4 }), 0);
  assert.equal(run(200, { gap: 5000, cost: 4 }), 0);
});

/** A pretend browser: frames `gap()` ms apart, and timers. */
function browser(gap) {
  let now = 0;
  let id = 0;
  let frames = 0;
  const due = new Map();
  const add = (cb, at) => { due.set(id += 1, { cb, at }); return id; };
  return {
    slow: 0,
    get frames() { return frames; },
    get waiting() { return due.size; },
    io() {
      return {
        onSlow: () => { this.slow += 1; },
        frame: cb => add(t => { frames += 1; cb(t); }, now + gap()),
        cancelFrame: n => due.delete(n),
        later: (cb, ms) => add(cb, now + ms),
        cancelLater: n => due.delete(n),
      };
    },
    run(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...due].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        due.delete(next[0]);
        now = next[1].at;
        next[1].cb(now);
      }
      now = end;
    },
  };
}

test('a smooth page is only timed now and then, and keeps its moving fort', () => {
  const b = browser(() => 16.7);
  createPageWatch(b.io()).start();
  b.run(60_000);
  assert.equal(b.slow, 0);
  assert.ok(b.frames < 60 * 60 * 0.35, `${b.frames} frames asked for in a minute`);
});

test('a page slowed by the fort is noticed once, within a second, and the watch ends', () => {
  const b = browser(() => 40);
  createPageWatch(b.io()).start();
  b.run(1000);
  assert.equal(b.slow, 1);
  assert.equal(b.waiting, 0);
});

test('scrolling is timed at once, even between samples', () => {
  let gap = 16.7;
  const b = browser(() => gap);
  const watch = createPageWatch(b.io());
  watch.start();
  b.run(WATCH_MS + 200);
  gap = 60;
  watch.look();
  watch.look();
  assert.equal(b.waiting, 1);
  b.run(1200);
  assert.equal(b.slow, 1);
});

test('a stopped watch asks for nothing more', () => {
  const b = browser(() => 60);
  const watch = createPageWatch(b.io());
  watch.start();
  b.run(100);
  watch.stop();
  watch.look();
  b.run(5000);
  assert.equal(b.slow, 0);
  assert.equal(b.waiting, 0);
});
