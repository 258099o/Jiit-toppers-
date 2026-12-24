import test from 'node:test';
import assert from 'node:assert/strict';
import { weekAheadLine, weeklySummary } from '../lib/assistant/weekly-summary.mjs';
import { dueReminders } from '../lib/assistant/reminders.mjs';

// Sunday 2027-02-07, 7:30 pm in India.
const now = Date.parse('2027-02-07T14:00:00Z');
const history = {
  semester: 'EVEN', target: 75,
  days: {
    '2027-01-30': { ds: [20, 18, 'Data Structures'], prob: [20, 16, 'Probability'] },
    '2027-02-06': { ds: [24, 22, 'Data Structures'], prob: [24, 17, 'Probability'] },
  },
};
const tasks = [
  { title: 'Lab record', dueDate: '2027-02-03', completed: true },
  { title: 'Read unit 3', dueDate: '2027-02-05', completed: false },
  { title: 'Assignment 2', dueDate: '2027-02-10', completed: false },
  { title: 'Old', dueDate: '2027-01-10', completed: false },
];
const exams = [{ title: 'Probability · T2', startsAt: '2027-02-11T04:00:00Z' }, { title: 'Later', startsAt: '2027-03-01T04:00:00Z' }];
const timetable = [{ day: 1 }, { day: 1 }, { day: 2 }, { day: 3 }, { day: 7 }];

test('summarises the past week and the next one', () => {
  const s = weeklySummary({ history, tasks, exams, timetable, now, closed: new Set(['2027-02-10']) });
  assert.equal(s.today, '2027-02-07');
  assert.ok(Math.abs(s.attendance.pct - (39 / 48) * 100) < 1e-9);
  assert.equal(s.attendance.change, Math.round(((39 / 48) * 100 - 85) * 10) / 10);
  assert.deepEqual(s.attendance.dropped.map(d => d.name), ['Probability']);
  assert.deepEqual(s.attendance.below, ['Probability']);
  assert.deepEqual(s.tasksPast, { due: 2, done: 1, open: ['Read unit 3'] });
  assert.equal(s.tasksNext, 1);
  assert.deepEqual(s.examsNext, [{ title: 'Probability', date: '2027-02-11' }]);
  // Mon 2 + Tue 1 (Wed the 10th is closed), Sunday never counts.
  assert.equal(s.classesNext, 3);
  assert.equal(s.closedNext, 1);
  assert.deepEqual(s.busiest, { day: '2027-02-08', classes: 2 });
  // 17 of 24 in Probability: 4 more in a row reach 75%.
  assert.deepEqual(s.nextSteps.map(n => n.text), [
    'Attend the next 4 Probability classes in a row to get back to 75%.',
    `Quiz yourself for Probability before ${new Date('2027-02-11T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}.`,
    'Finish “Read unit 3”.',
  ]);
  assert.equal(weekAheadLine(s), '3 classes, 1 exam and 1 task due in the next seven days.');
});

test('an empty device has nothing to summarise', () => {
  const s = weeklySummary({ now });
  assert.equal(s.hasAnything, false);
  assert.equal(s.attendance, null);
  assert.equal(weekAheadLine(s), 'Nothing on your plan for the next seven days.');
});

test('Sunday evening brings a week-ahead notification, once', () => {
  const due = dueReminders({ timetable: [], exams, tasks, now });
  const week = due.find(r => r.id === 'week:2027-02-07');
  assert.ok(week, 'no week-ahead reminder');
  assert.equal(week.href, '/dashboard#week');
  assert.equal(dueReminders({ exams, tasks, now, sent: { 'week:2027-02-07': 1 } }).some(r => r.id.startsWith('week:')), false);
  // Not on a Saturday evening.
  assert.equal(dueReminders({ exams, tasks, now: now - 86_400_000 }).some(r => r.id.startsWith('week:')), false);
});
