import assert from 'node:assert/strict';
import test from 'node:test';
import { daylightFor, JIIT_NOIDA, moonPosition, phaseFor, solarElevation, WEATHER_LABEL, weatherFromCode, WEATHERS } from '../lib/world/sky.mjs';
import { calendarEntries, daysBetween, entriesOn, upcomingEntries } from '../lib/calendar/jiit-calendar.mjs';
import { festivalOn, festivalWish, istYmd, nextFestival } from '../lib/calendar/festivals.mjs';
import vm from 'node:vm';
import { normalizeTheme, themeInitScript } from '../lib/site/theme-init.mjs';

const el = iso => solarElevation(Date.parse(iso), JIIT_NOIDA.lat, JIIT_NOIDA.lon);

test('sun is high at Noida winter noon and below the horizon at midnight', () => {
  const noon = el('2026-12-22T06:30:00Z'); // 12:00 IST
  assert.ok(noon > 35 && noon < 40, `noon ${noon}`);
  assert.ok(el('2026-12-22T18:30:00Z') < -60); // midnight IST
});

test('sunrise and sunset in Noida happen near the horizon', () => {
  assert.ok(Math.abs(el('2026-12-22T01:42:00Z')) < 1.5); // ~07:12 IST
  assert.ok(Math.abs(el('2026-12-22T12:00:00Z')) < 1.5); // ~17:30 IST
});

test('daylight blends smoothly and phases follow elevation', () => {
  assert.equal(daylightFor(-20), 0);
  assert.equal(daylightFor(30), 1);
  const mid = daylightFor(-0.5);
  assert.ok(mid > 0.3 && mid < 0.7);
  assert.equal(phaseFor(-10), 'night');
  assert.equal(phaseFor(2), 'twilight');
  assert.equal(phaseFor(20), 'day');
});

test('weather codes map to looks', () => {
  assert.equal(weatherFromCode(0), 'clear');
  assert.equal(weatherFromCode(3), 'clouds');
  assert.equal(weatherFromCode(45), 'fog');
  assert.equal(weatherFromCode(63), 'rain');
  assert.equal(weatherFromCode(81), 'rain');
  assert.equal(weatherFromCode(66), 'rain');
  assert.equal(weatherFromCode(73), 'snow');
  assert.equal(weatherFromCode(86), 'snow');
  assert.ok(!WEATHERS.includes('snow'), 'snow is never a look to pick, only live weather');
  assert.equal(WEATHER_LABEL.snow, 'Snow');
  assert.equal(weatherFromCode(95), 'storm');
  assert.equal(weatherFromCode(1, 1200), 'haze');
  assert.equal(weatherFromCode('x'), 'clear');
});

test('festivals come from the published dates', () => {
  assert.equal(festivalOn('2026-11-08')?.look, 'diwali');
  assert.equal(festivalOn('2027-03-23')?.look, 'holi');
  assert.equal(festivalOn('2027-01-26')?.look, 'tricolour');
  assert.equal(festivalOn('2026-12-25')?.name, 'Christmas');
  assert.equal(festivalOn('2027-01-01')?.name, 'New Year');
  assert.equal(festivalOn('2026-12-31')?.name, 'New Year');
  assert.equal(festivalOn('2026-12-22'), null);
});

test('academic calendar is sorted and answers "what is on"', () => {
  const all = calendarEntries();
  for (let i = 1; i < all.length; i += 1) assert.ok(all[i - 1].start <= all[i].start);
  for (const e of all) assert.ok(!e.end || e.end >= e.start, e.title);
  assert.ok(entriesOn('2026-12-22').some(e => e.title === 'Winter vacation'));
  const next = upcomingEntries('2026-12-22', 3);
  assert.equal(next[0].title, 'Winter vacation');
  assert.equal(daysBetween('2026-12-22', '2027-01-04'), 13);
});

test('India date and the next festival', () => {
  assert.equal(istYmd(Date.parse('2026-12-22T19:00:00Z')), '2026-12-23');
  assert.deepEqual(nextFestival('2026-12-22')?.date, '2026-12-24');
  assert.equal(nextFestival('2026-12-24')?.festival.name, 'New Year');
});

test('prepaint sky follows JIIT time independently of manual theme', () => {
  const run = (pref, iso) => {
    const doc = { documentElement: { dataset: {} } };
    const RealDate = Date;
    const FakeDate = class extends RealDate { static now() { return RealDate.parse(iso); } };
    vm.runInNewContext(themeInitScript, {
      localStorage: { getItem: () => { if (pref === undefined) throw new Error("blocked"); return pref; } },
      document: doc,
      window: { matchMedia: () => ({ matches: true }) },
      Date: FakeDate,
      Math,
    });
    return doc.documentElement.dataset;
  };
  for (const [iso, sky] of [
    ['2026-12-22T06:30:00Z', 'day'],
    ['2026-12-22T12:00:00Z', 'twilight'],
    ['2026-12-22T16:30:00Z', 'night'],
    ['2027-06-22T12:00:00Z', 'day'],
  ]) {
    for (const pref of [null, undefined, 'auto', 'system', 'light', 'dark']) {
      const result = run(pref, iso);
      assert.equal(result.sky, sky);
      assert.equal(result.theme, pref === 'dark' ? 'dark' : 'light');
      assert.equal(result.theme, normalizeTheme(pref));
    }
  }
});

test('time of day at JIIT', async () => {
  const { timeOfDay } = await import('../lib/world/sky.mjs');
  const at = iso => timeOfDay(Date.parse(iso), JIIT_NOIDA.lat, JIIT_NOIDA.lon);
  assert.equal(at('2026-12-22T02:30:00Z'), 'morning'); // 8 am IST
  assert.equal(at('2026-12-22T08:30:00Z'), 'afternoon'); // 2 pm
  assert.equal(at('2026-12-22T12:00:00Z'), 'evening'); // 5:30 pm
  assert.equal(at('2026-12-22T16:30:00Z'), 'night'); // 10 pm
});

test('festival greetings name the student when known', () => {
  const christmas = festivalOn('2026-12-25');
  assert.equal(festivalWish(christmas, 'Kaustubh').title, 'Merry Christmas, Kaustubh!');
  assert.equal(festivalWish(christmas).title, 'Merry Christmas!');
  assert.match(festivalWish(festivalOn('2026-11-06')).body, /Diyas/);
});

test('the moon has its real phase over JIIT', () => {
  const { lat, lon } = JIIT_NOIDA;
  // Full moon 2026-12-24 01:28 UTC; new moon 2026-12-09 00:52 UTC.
  const full = moonPosition(Date.parse('2026-12-24T01:28:00Z'), lat, lon);
  assert.ok(full.illumination > 0.97, `full ${full.illumination}`);
  const fresh = moonPosition(Date.parse('2026-12-09T00:52:00Z'), lat, lon);
  assert.ok(fresh.illumination < 0.03, `new ${fresh.illumination}`);
  assert.equal(moonPosition(Date.parse('2026-12-16T00:00:00Z'), lat, lon).waxing, true);
  // A full moon sets at dawn (6:58 am in India here), stands high at midnight and is down at noon.
  assert.ok(full.elevation > -2 && full.elevation < 12, `dawn elevation ${full.elevation}`);
  const midnight = moonPosition(Date.parse('2026-12-23T18:30:00Z'), lat, lon).elevation;
  assert.ok(midnight > 60, `midnight elevation ${midnight}`);
  assert.ok(moonPosition(Date.parse('2026-12-24T07:00:00Z'), lat, lon).elevation < 0);
});
