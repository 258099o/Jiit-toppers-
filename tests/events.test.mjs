import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarAnswer } from '../lib/assistant/calendar-answers.mjs';
import { calendarWithFests, campusAround, EVENTS, eventBySlug, eventForFestival, eventIcs, eventsByDate, lastDate, nextDate, upcomingEvent } from '../lib/calendar/events.mjs';
import { FEST_DATES } from '../lib/calendar/fest-dates.mjs';
import { ANNUAL_FESTIVALS, DATED_FESTIVALS, FESTIVAL_LOOKS, festivalsToPreview } from '../lib/calendar/festivals.mjs';
import { ACADEMIC_EVENTS, JIIT_HOLIDAYS } from '../lib/calendar/jiit-calendar.mjs';

test('every festival has a page, and every page is complete', () => {
  for (const f of [...DATED_FESTIVALS, ...ANNUAL_FESTIVALS]) assert.ok(eventForFestival(f.key), `${f.key} has no page`);
  assert.equal(new Set(EVENTS.map(e => e.slug)).size, EVENTS.length);
  const previews = new Set(festivalsToPreview().map(f => f.key));
  for (const e of EVENTS) {
    assert.match(e.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(e.about.length > 40 && e.marks.length === 3, e.slug);
    assert.ok(e.look === null || FESTIVAL_LOOKS.includes(e.look), e.slug);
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

// Every line of the DoPT 2027 list (Annexure I, then II) and the page it belongs to.
const DOPT_LINES = {
  '2027-01-26': ['republic-day'], '2027-03-10': ['eid-ul-fitr'], '2027-03-23': ['holi'], '2027-03-26': ['good-friday'],
  '2027-04-15': ['ram-navami', 'bihu-bengali-new-year'], '2027-04-19': ['mahavir-jayanti'], '2027-05-17': ['eid-ul-adha'],
  '2027-05-20': ['buddha-purnima'], '2027-06-16': ['muharram'], '2027-08-15': ['independence-day', 'milad-un-nabi', 'parsi-new-year'],
  '2027-08-25': ['janmashtami'], '2027-10-02': ['gandhi-jayanti'], '2027-10-09': ['dussehra'], '2027-10-29': ['diwali'],
  '2027-11-14': ['guru-nanak-jayanti'], '2027-12-25': ['christmas'],
  '2027-01-01': ['new-year'], '2027-01-14': ['makar-sankranti'], '2027-01-15': ['pongal', 'guru-gobind-singh-jayanti'],
  '2027-02-11': ['vasant-panchami'], '2027-02-19': ['shivaji-jayanti'], '2027-02-20': ['guru-ravidas-jayanti'],
  '2027-03-02': ['dayanand-saraswati-jayanti'], '2027-03-05': ['jamat-ul-vida'], '2027-03-06': ['maha-shivratri'],
  '2027-03-22': ['holika-dahan'], '2027-03-28': ['easter'], '2027-04-07': ['chaitra-navratri'],
  '2027-04-14': ['baisakhi', 'vishu-tamil-new-year', 'ambedkar-jayanti'], '2027-05-09': ['rabindra-jayanti'], '2027-07-05': ['rath-yatra'],
  '2027-08-17': ['raksha-bandhan'], '2027-09-04': ['ganesh-chaturthi'], '2027-09-12': ['onam'],
  '2027-10-06': ['navratri-durga-puja'], '2027-10-07': ['navratri-durga-puja'], '2027-10-08': ['navratri-durga-puja'],
  '2027-10-15': ['valmiki-jayanti'], '2027-10-18': ['karwa-chauth'], '2027-10-28': ['chhoti-diwali'], '2027-10-30': ['govardhan-puja'],
  '2027-10-31': ['bhai-dooj'], '2027-11-04': ['chhath-puja'], '2027-11-24': ['guru-tegh-bahadur-martyrdom-day'], '2027-12-12': ['hazrat-ali-birthday'],
};

test('every day on the Government of India 2027 list has a page and is on the calendar', () => {
  const rows = calendarWithFests();
  for (const [day, slugs] of Object.entries(DOPT_LINES)) for (const slug of slugs) {
    const date = nextDate(eventBySlug(slug), day);
    assert.ok(date.from <= day && date.to >= day, `${slug} is not on ${day}`);
    assert.ok(rows.some(r => r.href === `/events/${slug}` && r.start.slice(0, 7) === day.slice(0, 7)), `${slug} is missing from the calendar`);
  }
});

test('the calendar links JIIT days to their pages and lists nothing twice', () => {
  const rows = calendarWithFests();
  for (const h of JIIT_HOLIDAYS) assert.ok(rows.find(r => r.title === h.title)?.href, `${h.title} has no page`);
  const seen = rows.filter(r => r.href).map(r => `${r.href} ${r.start.slice(0, 7)}`);
  assert.equal(new Set(seen).size, seen.length);
  assert.equal(rows.filter(r => r.href === '/events/eid-ul-fitr').length, 1);
});

test('the assistant answers for the festival asked about', () => {
  assert.match(calendarAnswer('when is diwali?', '2026-12-29'), /Diwali is on Fri, 29 Oct 2027/);
  assert.match(calendarAnswer('when is eid', '2026-12-29'), /Eid-ul-Fitr is on/);
  assert.match(calendarAnswer('when is the next holiday', '2026-12-29'), /Republic Day/);
  assert.match(calendarAnswer('when is impressions', '2026-12-29'), /not been announced/);
});

test('announced fest dates are real days and reach the page', () => {
  const real = d => /^\d{4}-\d\d-\d\d$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
  for (const [slug, dates] of Object.entries(FEST_DATES)) {
    const event = eventBySlug(slug);
    assert.equal(event?.kind, 'campus', `${slug} has no page`);
    for (const [from, to] of dates) {
      assert.ok(real(from) && real(to) && from <= to, `${slug}: ${from} to ${to}`);
      assert.ok(event.dates.some(d => d.from === from && d.to === to), slug);
    }
  }
});

test('the next event is announced, but never a day of mourning or anything on one', () => {
  assert.equal(upcomingEvent('2027-01-16').event.slug, 'icsc-2027');
  assert.equal(upcomingEvent('2027-01-17').event.slug, 'republic-day');
  assert.equal(upcomingEvent('2027-03-25').event.slug, 'easter');
  for (const day of ['2027-03-26', '2027-06-16', '2027-11-24']) assert.equal(upcomingEvent(day), null, day);
});
