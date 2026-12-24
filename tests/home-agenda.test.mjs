import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAgenda, dayTimeline } from '../lib/home/agenda.mjs';

const ist = (ymd, hhmm) => Date.parse(`${ymd}T${hhmm}:00+05:30`);

test('places today\'s classes on the college day with a now line', () => {
  const slots = [{ id: 'a', day: 3, start: '09:00', end: '10:00', subject: 'DBMS', room: 'G1' }, { id: 'b', day: 3, start: '13:00', end: '15:00', subject: 'DBMS Lab', kind: 'lab' }, { id: 'c', day: 4, start: '09:00', end: '10:00', subject: 'Other' }];
  const t = dayTimeline(slots, 3, 9 * 60 + 30);
  assert.equal(t.blocks.length, 2);
  assert.equal(t.blocks[0].left, 10);
  assert.equal(t.current.subject, 'DBMS');
  assert.equal(t.next.subject, 'DBMS Lab');
  assert.equal(t.now, 15);
  assert.equal(t.remaining, 2);
  assert.equal(dayTimeline(slots, 3, 20 * 60).now, null);
  assert.equal(dayTimeline(slots, 3, 20 * 60).remaining, 0);
});

test('one dated list for the week: exams, deadlines, tasks and JIIT dates', () => {
  const now = ist('2026-12-24', '10:00');
  const groups = buildAgenda({
    now,
    exams: [{ title: 'Maths · T2', startsAt: new Date(ist('2026-12-26', '10:00')).toISOString(), venue: 'G-1' }],
    assignments: [{ title: 'Lab report', due: new Date(ist('2026-12-24', '23:59')).toISOString(), course: 'DBMS', state: 'open' }, { title: 'Done one', due: new Date(ist('2026-12-25', '10:00')).toISOString(), state: 'done' }],
    tasks: [{ title: 'Revise unit 3', dueDate: '2026-12-25' }, { title: 'Old', dueDate: '2026-12-20' }],
    calendar: [{ start: '2026-12-25', title: 'Christmas', kind: 'holiday' }, { start: '2027-02-01', title: 'Far away', kind: 'event' }],
  });
  assert.deepEqual(groups.map(g => g.label.split(' ')[0]), ['Today', 'Tomorrow', 'Sat,']);
  assert.equal(groups[0].items[0].time, 'due 11:59 pm');
  assert.deepEqual(groups[1].items.map(i => i.kind), ['off', 'task']);
  assert.equal(groups[2].items[0].meta, 'T2, G-1');
});
