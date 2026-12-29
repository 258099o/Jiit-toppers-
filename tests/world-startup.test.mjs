import assert from 'node:assert/strict';
import test from 'node:test';
import { createMailbox } from '../lib/world/mailbox.mjs';
import { pageProgress } from '../lib/world/page-progress.mjs';

const recorder = () => {
  const calls = [];
  return { calls, setSky: v => calls.push(['setSky', v]), setStation: (k, s) => calls.push(['setStation', k, s]), setScroll: v => calls.push(['setScroll', v]) };
};

test('calls made while the fort is being built arrive once it is ready, latest of each kind only', () => {
  const box = createMailbox();
  const fort = recorder();
  for (let i = 0; i < 100; i += 1) box.send('setScroll', i / 100);
  box.send('setSky', 'dusk');
  box.send('setStation', 'mess', 0.2);
  box.send('setSky', 'night');
  box.open(fort);
  assert.deepEqual(fort.calls, [['setScroll', 0.99], ['setStation', 'mess', 0.2], ['setSky', 'night']]);
  box.send('setScroll', 1);
  assert.deepEqual(fort.calls.at(-1), ['setScroll', 1]);
});

test('leaving mid-build delivers nothing, even if the fort finishes later', () => {
  const box = createMailbox();
  const fort = recorder();
  box.send('setSky', 'day');
  box.close();
  box.open(fort);
  box.send('setSky', 'night');
  assert.deepEqual(fort.calls, []);
});

test('an ordinary page runs from 0 at the top to 1 at the bottom', () => {
  const page = { viewHeight: 800, pageHeight: 2800 };
  assert.equal(pageProgress({ ...page, scrollY: 0 }), 0);
  assert.equal(pageProgress({ ...page, scrollY: 1000 }), 0.5);
  assert.equal(pageProgress({ ...page, scrollY: 2000 }), 1);
  assert.equal(pageProgress({ ...page, scrollY: -60 }), 0);
  assert.equal(pageProgress({ scrollY: 0, viewHeight: 800, pageHeight: 500 }), 0);
});

test('on the landing page each chapter reaches its own camera stop, however tall it is', () => {
  const chapterTops = [0, 1000, 1500, 4000];
  const at = scrollY => pageProgress({ scrollY, viewHeight: 800, pageHeight: 5000, chapterTops });
  assert.equal(at(1000 - 200), 1 / 3);
  assert.equal(at(1500 - 200), 2 / 3);
  assert.equal(at(4000 - 200), 1);
  assert.equal(at(9999), 1);
  let last = -1;
  for (let y = 0; y <= 4200; y += 50) { assert.ok(at(y) >= last); last = at(y); }
});
