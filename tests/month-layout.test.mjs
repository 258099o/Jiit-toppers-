import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutWeek } from '../lib/calendar/month-layout.mjs';
import { calendarWithFests } from '../lib/calendar/events.mjs';

const WEEK = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];
const entry = (title, start, end, kind = 'event') => ({ title, start, end, kind, term: 'ODD' });

test('a long event is one bar, cut at the edges of the week', () => {
  const { bars, lanes } = layoutWeek(WEEK, [entry('Vacation', '2026-12-15', '2027-01-03', 'break'), entry('Before', '2026-12-26')]);
  assert.equal(bars.length, 1);
  assert.deepEqual([bars[0].from, bars[0].to, bars[0].starts, bars[0].ends, lanes], [0, 6, false, false, 1]);
});

test('exams come first, and what does not fit is counted on its days', () => {
  const { bars, more } = layoutWeek(WEEK, [
    entry('Range', '2026-12-28', '2026-12-30'), entry('A', '2026-12-29'), entry('B', '2026-12-29'), entry('Exam', '2026-12-29', '2026-12-29', 'exam'),
  ]);
  assert.equal(bars[0].entry.title, 'Exam');
  assert.equal(bars[0].lane, 0);
  assert.deepEqual(more, [0, 1, 1, 1, 0, 0, 0]);
});

test('across the real calendar no two bars overlap and nothing is lost', () => {
  const all = calendarWithFests();
  for (let t = Date.parse('2026-07-05T00:00:00Z'); t < Date.parse('2027-12-31T00:00:00Z'); t += 7 * 864e5) {
    const days = Array.from({ length: 7 }, (_, i) => new Date(t + i * 864e5).toISOString().slice(0, 10));
    const { bars, more } = layoutWeek(days, all);
    days.forEach((day, i) => {
      const here = bars.filter(b => b.from <= i && b.to >= i);
      assert.equal(new Set(here.map(b => b.lane)).size, here.length, day);
      assert.equal(here.length + more[i], all.filter(e => e.start <= day && (e.end ?? e.start) >= day).length, day);
    });
  }
});
