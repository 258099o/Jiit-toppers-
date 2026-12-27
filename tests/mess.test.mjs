import test from 'node:test';
import assert from 'node:assert/strict';
import { istNow, mealNow, mealsFor, messMenuSchema, splitItems, weekStartOf } from '../lib/mess/mess.mjs';
import { ANNAPURNA_DEFAULT_MENU, buildDefaultAnnapurnaRecord } from '../lib/mess/annapurna-default.mjs';
import { CAFE_MENU_SECTIONS, filterCafeMenu } from '../lib/mess/cafe-menu.mjs';

const empty = { breakfast: [], lunch: [], snacks: [], dinner: [] };
const menu = {
  days: [
    { day: 1, meals: { breakfast: ['Poha', 'Tea'], lunch: ['Rajma', 'Rice'], snacks: ['Samosa'], dinner: ['Paneer', 'Roti'] } },
    { day: 2, meals: { ...empty, breakfast: ['Paratha'] } },
  ],
  times: { breakfast: { start: '07:30', end: '09:30' }, lunch: { start: '12:00', end: '14:00' }, snacks: { start: '17:00', end: '18:00' }, dinner: { start: '19:30', end: '21:30' } },
};
// 21 Dec 2026 is a Monday. 08:00 IST = 02:30 UTC.
const ist = (day, hh, mm) => new Date(Date.UTC(2026, 11, 20 + day, hh, mm) - 330 * 60_000);

test('India time is used regardless of the server time zone', () => {
  assert.deepEqual(istNow(new Date('2026-12-21T02:30:00Z')), { ymd: '2026-12-21', day: 1, minute: 480 });
  // 20:00 UTC on Sunday is already 01:30 Monday in India.
  assert.deepEqual(istNow(new Date('2026-12-20T20:00:00Z')), { ymd: '2026-12-21', day: 1, minute: 90 });
});

test('weeks start on the Monday in India', () => {
  assert.equal(weekStartOf(new Date('2026-12-23T10:00:00Z')), '2026-12-21');
  assert.equal(weekStartOf(new Date('2026-12-27T17:00:00Z')), '2026-12-21'); // Sunday 22:30 IST
  assert.equal(weekStartOf(new Date('2026-12-27T19:00:00Z')), '2026-12-28'); // Monday 00:30 IST
});

test('pasted items are split, trimmed and de-duplicated', () => {
  assert.deepEqual(splitItems(' Poha,  tea\nBanana ; poha •  Jalebi '), ['Poha', 'tea', 'Banana', 'Jalebi']);
  assert.deepEqual(splitItems(''), []);
  assert.equal(splitItems(Array.from({ length: 30 }, (_, i) => `Item ${i}`).join(',')).length, 20);
});

test('the current and next meal follow the published times', () => {
  let result = mealNow(menu, ist(1, 8, 0));
  assert.deepEqual(result.current, { meal: 'breakfast', end: '09:30' });
  assert.equal(result.next?.meal, 'lunch');
  assert.equal(result.next?.inMinutes, 240);

  result = mealNow(menu, ist(1, 22, 0));
  assert.equal(result.current, null);
  // Tuesday has breakfast only.
  assert.deepEqual({ meal: result.next?.meal, day: result.next?.day, dayOffset: result.next?.dayOffset }, { meal: 'breakfast', day: 2, dayOffset: 1 });

  // Tuesday 12:30: lunch time, but no lunch is listed, so nothing is current.
  result = mealNow(menu, ist(2, 12, 30));
  assert.equal(result.current, null);
  // Next listed meal is Monday breakfast, six days on.
  assert.equal(result.next?.day, 1);
  assert.equal(result.next?.dayOffset, 6);
});

test('without serving times there is no current meal', () => {
  assert.deepEqual(mealNow({ days: menu.days }, ist(1, 8, 0)), { day: 1, current: null, next: null });
  assert.deepEqual(mealsFor(menu, 1)?.snacks, ['Samosa']);
  assert.equal(mealsFor(menu, 5), null);
});

test('the publish schema accepts a valid week and rejects bad input', () => {
  const valid = { mess: 'Sector 62 hostel mess', weekStart: '2026-12-21', days: menu.days, times: menu.times, sourceUrl: '' };
  const parsed = messMenuSchema.safeParse(valid);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.status, 'PUBLISHED');
  assert.equal(parsed.data.sourceUrl, null);

  const bad = (patch) => messMenuSchema.safeParse({ ...valid, ...patch }).success;
  assert.equal(bad({ weekStart: '2026-12-22' }), false, 'week must start on Monday');
  assert.equal(bad({ weekStart: '2026-02-30' }), false, 'impossible date');
  assert.equal(bad({ days: [menu.days[0], menu.days[0]] }), false, 'duplicate day');
  assert.equal(bad({ days: [{ day: 3, meals: empty }] }), false, 'no items at all');
  assert.equal(bad({ times: { lunch: { start: '14:00', end: '12:00' } } }), false, 'end before start');
  assert.equal(bad({ sourceUrl: 'javascript:alert(1)' }), false, 'unsafe link');
  assert.equal(bad({ createdById: 'someone' }), false, 'unknown keys are rejected');
});

test('cafe menu sections contain all items and filter cleanly by query, category, and Under ₹50', () => {
  const totalItems = CAFE_MENU_SECTIONS.reduce((sum, s) => sum + s.items.length, 0);
  assert.equal(totalItems, 54);

  const masala = filterCafeMenu(CAFE_MENU_SECTIONS, { query: 'dosa' });
  assert.equal(masala.length, 1);
  assert.equal(masala[0].items[0].name, 'Dosa (Masala)');
  assert.equal(masala[0].items[0].price, '₹70');

  const budgetSnacks = filterCafeMenu(CAFE_MENU_SECTIONS, { categoryId: 'snacks', under50: true });
  assert.equal(budgetSnacks.length, 1);
  assert.ok(budgetSnacks[0].items.every(item => item.numericPrice !== null && item.numericPrice <= 50));
  assert.ok(budgetSnacks[0].items.some(item => item.name === 'Samosa' && item.price === '₹12'));
});

test('built-in Annapurna default menu passes schema validation across all 7 days', () => {
  const parsed = messMenuSchema.safeParse({
    mess: 'Annapurna Mess',
    weekStart: '2026-12-21',
    days: ANNAPURNA_DEFAULT_MENU.days,
    times: ANNAPURNA_DEFAULT_MENU.times,
  });
  assert.equal(parsed.success, true);
  assert.equal(ANNAPURNA_DEFAULT_MENU.days.length, 7);
  const record = buildDefaultAnnapurnaRecord('2026-12-21');
  assert.equal(record.mess, 'Annapurna Mess');
  assert.ok(mealsFor(record.menu, 7).dinner.includes('Paneer Makhani'));
});
