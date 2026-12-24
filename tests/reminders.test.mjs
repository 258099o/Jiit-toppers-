import test from 'node:test';
import assert from 'node:assert/strict';
import { dueReminders } from '../lib/assistant/reminders.mjs';

// 2026-12-23 is a Wednesday (ISO day 3). IST = UTC + 5:30.
const ist = (ymd, hhmm) => Date.parse(`${ymd}T${hhmm}:00+05:30`);

test('reminds 10 minutes before a class, once', () => {
  const timetable = [{ id: 'a', day: 3, start: '09:00', subject: 'Database Systems', room: 'CR-4' }, { id: 'b', day: 4, start: '09:00', subject: 'Other day' }];
  const at = ist('2026-12-23', '08:52');
  const classes = input => dueReminders(input).filter(r => r.id.startsWith('class:'));
  const due = classes({ timetable, now: at });
  assert.equal(due.length, 1);
  assert.match(due[0].title, /Database Systems at 9:00 am/);
  assert.match(due[0].body, /Room CR-4/);
  assert.equal(classes({ timetable, now: at, sent: { [due[0].id]: 1 } }).length, 0);
  assert.equal(classes({ timetable, now: ist('2026-12-23', '08:40') }).length, 0);
  // Short attendance: a nudge not to skip. A closed day: nothing.
  assert.match(classes({ timetable, now: at, short: ['DATABASE SYSTEMS'] })[0].body, /don’t skip/);
  assert.equal(dueReminders({ timetable, now: at, closed: ['2026-12-23'] }).length, 0);
  // The morning overview.
  assert.match(dueReminders({ timetable, now: ist('2026-12-23', '07:05') })[0].title, /1 class today/);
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

test('reminds about Classroom deadlines, the calendar and flashcards', () => {
  const due = new Date(ist('2026-12-24', '23:59')).toISOString();
  const assignments = [{ id: 'w', title: 'Lab report 3', course: 'DBMS', due, state: 'open', link: 'https://classroom.google.com/x' }, { id: 'old', title: 'Quiz 1', due: new Date(ist('2026-12-20', '10:00')).toISOString(), state: 'missing' }];
  const evening = dueReminders({ assignments, now: ist('2026-12-24', '01:00') });
  assert.ok(evening.some(r => r.id.startsWith('asg-day:') && /today at 11:59 pm/.test(r.title)));
  assert.ok(dueReminders({ assignments, now: ist('2026-12-24', '22:00') }).some(r => r.id.startsWith('asg-soon:') && /Lab report 3/.test(r.title)));
  assert.ok(dueReminders({ assignments, now: ist('2026-12-24', '18:30') }).some(r => /1 Classroom assignment is overdue/.test(r.title)));
  assert.ok(!dueReminders({ assignments: [{ ...assignments[0], state: 'done' }], now: ist('2026-12-24', '22:00') }).length);
  const calendar = [{ start: '2026-12-25', title: 'Christmas', kind: 'holiday' }, { start: '2026-12-27', title: 'Fee payment', kind: 'deadline' }];
  const cal = dueReminders({ calendar, now: ist('2026-12-24', '19:30') });
  assert.ok(cal.some(r => r.title === 'Tomorrow: Christmas' && /No classes/.test(r.body)));
  assert.ok(cal.some(r => r.title === 'In 3 days: Fee payment'));
  assert.ok(dueReminders({ flashcardsDue: 8, now: ist('2026-12-24', '18:10') }).some(r => /8 flashcards/.test(r.title)));
  assert.equal(dueReminders({ flashcardsDue: 3, now: ist('2026-12-24', '18:10') }).length, 0);
});

test('reminds 3 days before an exam and on the morning of it', () => {
  const exams = [{ id: 'x', title: 'Maths · T2', startsAt: new Date(ist('2026-12-27', '10:00')).toISOString() }];
  assert.ok(dueReminders({ exams, now: ist('2026-12-24', '18:30') }).some(r => r.title === 'Maths in 3 days'));
  assert.ok(dueReminders({ exams, now: ist('2026-12-27', '07:00') }).some(r => r.title === 'Maths today at 10:00 am'));
});
