import test from 'node:test';
import assert from 'node:assert/strict';
import { dueReminders } from '../lib/assistant/reminders.mjs';

// 2026-12-23 is a Wednesday (ISO day 3). IST = UTC + 5:30.
const ist = (ymd, hhmm) => Date.parse(`${ymd}T${hhmm}:00+05:30`);

test('reminds 10 minutes before a class, once', () => {
  const timetable = [{ id: 'a', day: 3, start: '09:00', subject: 'Database Systems', room: 'CR-4' }, { id: 'b', day: 4, start: '09:00', subject: 'Other day' }];
  const at = ist('2026-12-23', '08:52');
  const due = dueReminders({ timetable, now: at });
  assert.equal(due.length, 1);
  assert.match(due[0].title, /Database Systems at 9:00 am/);
  assert.match(due[0].body, /Room CR-4/);
  assert.equal(dueReminders({ timetable, now: at, sent: { [due[0].id]: 1 } }).length, 0);
  assert.equal(dueReminders({ timetable, now: ist('2026-12-23', '08:40') }).length, 0);
});

test('reminds the evening before and the hour before an exam', () => {
  const exams = [{ id: 'e', title: 'Probability · T2', startsAt: new Date(ist('2026-12-24', '10:00')).toISOString(), venue: 'G-1' }];
  assert.equal(dueReminders({ exams, now: ist('2026-12-23', '19:00') }).length, 0);
  const eve = dueReminders({ exams, now: ist('2026-12-23', '20:30') });
  assert.equal(eve.length, 1);
  assert.match(eve[0].title, /Probability tomorrow at 10:00 am/);
  const hour = dueReminders({ exams, now: ist('2026-12-24', '09:15') });
  assert.equal(hour.length, 1);
  assert.match(hour[0].title, /in 45 min/);
});

test('nudges about open tasks due today after 7 pm', () => {
  const tasks = [{ title: 'Solve T2 papers', dueDate: '2026-12-23', completed: false }, { title: 'Done one', dueDate: '2026-12-23', completed: true }];
  assert.equal(dueReminders({ tasks, now: ist('2026-12-23', '18:00') }).length, 0);
  const due = dueReminders({ tasks, now: ist('2026-12-23', '19:05') });
  assert.equal(due.length, 1);
  assert.match(due[0].title, /^1 study task due today/);
});
