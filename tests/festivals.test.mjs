import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  activeFestival, ANNUAL_FESTIVALS, comingFestival, DATED_FESTIVALS, FESTIVAL_LOOKS, festivalOn, festivalsToPreview, festivalWish, nextFestival, previewedFestival,
} from '../lib/calendar/festivals.mjs';
import { entriesOn, JIIT_HOLIDAYS } from '../lib/calendar/jiit-calendar.mjs';

const on = ymd => { const f = festivalOn(ymd); return f ? [f.name, f.look] : null; };

test('Christmas and New Year snow, and the New Year window wraps the year', () => {
  assert.equal(festivalOn('2026-12-23'), null);
  assert.deepEqual(on('2026-12-24'), ['Christmas', 'snow']);
  assert.deepEqual(on('2026-12-25'), ['Christmas', 'snow']);
  assert.equal(festivalOn('2026-12-26'), null);
  assert.equal(festivalOn('2026-12-30'), null);
  assert.deepEqual(on('2026-12-31'), ['New Year', 'newyear']);
  assert.deepEqual(on('2027-01-01'), ['New Year', 'newyear']);
  assert.deepEqual(on('2027-01-10'), ['New Year', 'newyear']);
  assert.equal(festivalOn('2027-01-11'), null);
  assert.equal(activeFestival(null, '2027-01-10')?.name, 'New Year');
  assert.equal(activeFestival(null, '2027-01-11'), null);
  assert.deepEqual(on('2027-12-31'), ['New Year', 'newyear']);
  assert.deepEqual(on('2028-01-01'), ['New Year', 'newyear']);
  assert.deepEqual(on('2028-01-10'), ['New Year', 'newyear']);
  assert.equal(festivalOn('2028-01-11'), null);
});

test('Lohri, Makar Sankranti and Pongal are three days in a row, each with its own look', () => {
  assert.equal(festivalOn('2027-01-12'), null);
  assert.deepEqual(on('2027-01-13'), ['Lohri', 'bonfire']);
  assert.deepEqual(on('2027-01-14'), ['Makar Sankranti', 'kites']);
  assert.equal(on('2027-01-15')[1], 'lights');
  assert.equal(festivalOn('2027-01-16'), null);
  assert.equal(nextFestival('2027-01-13').date, '2027-01-14');
  // The day of Sankranti moves between years, so nothing is claimed for 2028.
  assert.equal(festivalOn('2028-01-13'), null);
});

test('the eve of Holi has the bonfire and Holi has the colours', () => {
  assert.equal(festivalOn('2027-03-21'), null);
  assert.deepEqual(on('2027-03-22'), ['Holika Dahan', 'bonfire']);
  assert.deepEqual(on('2027-03-23'), ['Holi', 'holi']);
  assert.equal(festivalOn('2027-03-24'), null);
});

test('national days fly the tricolour every year', () => {
  for (const year of [2027, 2028]) {
    assert.deepEqual(on(`${year}-01-26`), ['Republic Day', 'tricolour']);
    assert.deepEqual(on(`${year}-08-15`), ['Independence Day', 'tricolour']);
  }
});

test('2027 dates match the DoPT holiday list', () => {
  const dopt = {
    'Makar Sankranti': '2027-01-14', 'Vasant Panchami': '2027-02-11', 'Maha Shivratri': '2027-03-06', 'Eid-ul-Fitr': '2027-03-10',
    'Holika Dahan': '2027-03-22', Holi: '2027-03-23', Easter: '2027-03-28', 'Chaitra Navratri and Ugadi': '2027-04-07',
    'Baisakhi and Ambedkar Jayanti': '2027-04-14', 'Ram Navami': '2027-04-15', 'Mahavir Jayanti': '2027-04-19', 'Eid-ul-Adha': '2027-05-17',
    'Buddha Purnima': '2027-05-20', 'Rath Yatra': '2027-07-05', 'Raksha Bandhan': '2027-08-17', Janmashtami: '2027-08-25',
    'Ganesh Chaturthi': '2027-09-04', Onam: '2027-09-12', 'Navratri and Durga Puja': '2027-10-06', Dussehra: '2027-10-09',
    Diwali: '2027-10-29', 'Chhath Puja': '2027-11-04', 'Guru Nanak Jayanti': '2027-11-14',
  };
  for (const [name, ymd] of Object.entries(dopt)) assert.equal(festivalOn(ymd)?.name, name, ymd);
});

test('JIIT holidays that are festivals are decorated on the listed day', () => {
  for (const h of JIIT_HOLIDAYS) assert.ok(festivalOn(h.start), `${h.title} ${h.start}`);
  assert.ok(entriesOn('2027-02-27').some(e => e.title === 'JYC Function'));
  assert.equal(festivalOn('2027-02-28').name, 'JYC Function');
});

test('days of mourning are never decorated', () => {
  assert.equal(festivalOn('2027-03-26'), null); // Good Friday
  assert.equal(festivalOn('2027-06-16'), null); // Muharram
  assert.equal(festivalOn('2027-11-24'), null); // Guru Tegh Bahadur's martyrdom day
});

test('every festival is well formed, and dated windows never overlap', () => {
  const all = [...DATED_FESTIVALS, ...ANNUAL_FESTIVALS];
  assert.equal(new Set(all.map(f => f.key)).size, all.length);
  for (const f of all) assert.ok(FESTIVAL_LOOKS.includes(f.look), f.key);
  for (const f of DATED_FESTIVALS) {
    assert.match(f.from, /^\d{4}-\d\d-\d\d$/);
    assert.ok(f.from <= f.to, f.key);
  }
  const sorted = [...DATED_FESTIVALS].sort((a, b) => a.from.localeCompare(b.from));
  for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i - 1].to < sorted[i].from, sorted[i].key);
  // Every look is used by some festival, so each can be previewed.
  assert.deepEqual(new Set(festivalsToPreview().map(f => f.look)), new Set(FESTIVAL_LOOKS));
});

test('every look is drawn in 2D and in 3D', () => {
  const read = name => readFileSync(new URL(`../components/world/${name}`, import.meta.url), 'utf8');
  const flat = read('festival-canvas.ts');
  const fort = read('festival-scenes.ts') + read('life.ts');
  for (const look of FESTIVAL_LOOKS) {
    // 'lights' is the 2D default.
    if (look !== 'lights') assert.ok(flat.includes(`case '${look}':`), `2D ${look}`);
    assert.ok(fort.includes(`case '${look}':`) || fort.includes(`look === '${look}'`), `3D ${look}`);
  }
});

test('a preview shows for the day it was picked, and off means off', () => {
  const names = festivalsToPreview().map(f => f.name);
  assert.equal(new Set(names).size, names.length);
  assert.equal(names[0], 'Lohri');
  const preview = { festival: 'lohri-2027', previewDay: '2026-12-28' };
  assert.equal(activeFestival(preview, '2026-12-28')?.name, 'Lohri');
  assert.equal(previewedFestival(preview, '2026-12-28')?.name, 'Lohri');
  // Next day it is over, and a real festival shows as usual.
  assert.equal(activeFestival({ ...preview, previewDay: '2027-01-19' }, '2027-01-20'), null);
  assert.equal(activeFestival(preview, '2026-12-31')?.name, 'New Year');
  assert.equal(activeFestival({ festival: 'none' }, '2026-12-31'), null);
  assert.equal(activeFestival({ festival: 'auto' }, '2026-12-31')?.name, 'New Year');
  assert.equal(activeFestival({ festival: 'gone', previewDay: '2026-12-31' }, '2026-12-31')?.name, 'New Year');
  assert.equal(activeFestival(null, '2026-12-25')?.name, 'Christmas');
});

test('greetings fit the day, and snow is never called weather', () => {
  for (const f of [...DATED_FESTIVALS, ...ANNUAL_FESTIVALS]) {
    const { title, body } = festivalWish(f, 'Asha');
    assert.equal(title, `${f.greeting}, Asha!`);
    assert.ok(body.length > 20 && body.length < 180, f.key);
  }
  for (const day of ['2026-12-25', '2026-12-31']) assert.match(festivalWish(festivalOn(day)).body, /make-believe snow/i);
});

test('the biggest festivals dress the site up early, and nothing else does', () => {
  const early = ymd => activeFestival({ festival: 'auto' }, ymd)?.name ?? null;
  for (const [name, first, before] of [
    ['Christmas', '2027-12-19', '2027-12-18'], ['New Year', '2026-12-26', null], ['Diwali', '2027-10-22', '2027-10-21'],
    ['Holi', '2027-03-18', '2027-03-17'], ['Eid-ul-Fitr', '2027-03-07', null], ['Eid-ul-Adha', '2027-05-14', '2027-05-13'], ['Guru Nanak Jayanti', '2027-11-12', '2027-11-11'],
  ]) {
    assert.equal(early(first), name, first);
    if (before) assert.equal(early(before), null, before);
  }
  // The day's own festival comes first, and off means off.
  assert.equal(early('2027-03-06'), 'Maha Shivratri');
  assert.equal(early('2027-03-22'), 'Holika Dahan');
  assert.equal(early('2027-01-12'), null);
  assert.equal(activeFestival({ festival: 'none' }, '2026-12-29'), null);
  // The same object each time, so a page can compare it.
  assert.equal(activeFestival(null, '2026-12-29'), activeFestival(null, '2026-12-29'));
  // Days of mourning stay plain.
  for (const day of ['2027-03-26', '2027-06-16', '2027-11-24']) assert.equal(early(day), null);
  assert.equal(comingFestival('2026-12-29').date, '2026-12-31');
});
