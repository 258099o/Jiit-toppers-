import assert from 'node:assert/strict';
import test from 'node:test';
import { campusAround, EVENTS, eventBySlug, eventForFestival, eventIcs, eventsByDate, lastDate, nextDate } from '../lib/calendar/events.mjs';
import { ANNUAL_FESTIVALS, DATED_FESTIVALS, FESTIVAL_LOOKS, festivalsToPreview } from '../lib/calendar/festivals.mjs';
import { ACADEMIC_EVENTS } from '../lib/calendar/jiit-calendar.mjs';

test('every festival has a page, and every page is complete', () => {
  for (const f of [...DATED_FESTIVALS, ...ANNUAL_FESTIVALS]) assert.ok(eventForFestival(f.key), `${f.key} has no page`);
  assert.equal(new Set(EVENTS.map(e => e.slug)).size, EVENTS.length);
  const previews = new Set(festivalsToPreview().map(f => f.key));
  for (const e of EVENTS) {
    assert.match(e.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(e.about.length > 40 && e.marks.length === 3, e.slug);
    assert.ok(FESTIVAL_LOOKS.includes(e.look), e.slug);
    assert.ok(e.annual || e.links.length > 0, `${e.slug} names no source`);
    if (e.previewKey) assert.ok(previews.has(e.previewKey), `${e.slug} cannot be previewed`);
  }
});

test('Eid-ul-Fitr and Eid-ul-Adha are kept apart', () => {
  assert.equal(eventForFestival('eid-2027').slug, 'eid-ul-fitr');
  assert.equal(eventForFestival('eid-adha-2027').slug, 'eid-ul-adha');
});

test('campus dates come from the JIIT calendar', () => {
  for (const [slug, title] of [['jyc-function', 'JYC Function'], ['farewell', 'Farewell'], ['alumni-meet', 'JIIT Alumni Meet']]) {
    const entry = ACADEMIC_EVENTS.find(e => e.title === title);
    assert.deepEqual(eventBySlug(slug).dates, [{ from: entry.start, to: entry.end ?? entry.start }], slug);
  }
});

test('next and last dates', () => {
  const diwali = eventBySlug('diwali');
  assert.deepEqual(nextDate(diwali, '2026-12-29'), { from: '2027-10-29', to: '2027-10-29' });
  assert.deepEqual(lastDate(diwali, '2026-12-29'), { from: '2026-11-07', to: '2026-11-08' });
  const newYear = eventBySlug('new-year');
  assert.equal(nextDate(newYear, '2026-12-31').from, '2027-01-01');
  assert.equal(nextDate(newYear, '2027-01-01').from, '2027-01-01');
  assert.equal(nextDate(newYear, '2027-01-02').from, '2028-01-01');
  assert.equal(nextDate(eventBySlug('impressions'), '2026-12-29'), null);
  assert.equal(nextDate(diwali, '2027-10-30'), null, 'an unpublished year is never guessed');
});

test('the list runs soonest first with undated fests last', () => {
  const rows = eventsByDate('2026-12-29');
  assert.equal(rows.length, EVENTS.length);
  assert.equal(rows[0].event.slug, 'new-year');
  const dates = rows.map(r => r.date?.from ?? '9999');
  assert.deepEqual(dates, [...dates].sort());
});

test('exams near a festival are found', () => {
  const near = campusAround(nextDate(eventBySlug('maha-shivratri'), '2027-01-01'));
  assert.ok(near.some(e => e.kind === 'exam'));
});

test('calendar file covers the last day', () => {
  const event = eventBySlug('jyc-function');
  const ics = eventIcs(event, event.dates[0]);
  assert.match(ics, /DTSTART;VALUE=DATE:20270227\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20270301\r\n/);
});
