import test from 'node:test';
import assert from 'node:assert/strict';
import { autoRevisionPlan, dailyBrief } from '../lib/assistant/brief.mjs';
import { parseAction, parseDue } from '../lib/assistant/actions.mjs';

const today = '2026-12-23'; // a Wednesday
const record = {
  attendance: { savedAt: 'x', subjects: [{ name: 'Maths 3', code: 'MA', held: 40, attended: 28, percentage: 70 }, { name: 'DBMS', code: 'CI', held: 40, attended: 38, percentage: 95 }] },
  exams: { savedAt: 'x', events: [{ name: 'T2', slots: [{ name: 'Maths 3', code: '15B11MA311', date: '2026-12-30', start: '10:00', room: 'G1', seat: '12' }, { name: 'DBMS', code: '15B11CI312', date: '2027-01-02', start: '10:00', room: 'G2', seat: '3' }] }] },
  marks: { savedAt: 'x', rows: [{ code: '15B11MA311', subject: 'Maths 3', exam: 'T1', obtained: 6, full: 15 }, { code: '15B11CI312', subject: 'DBMS', exam: 'T1', obtained: 14, full: 15 }] },
};

test('the daily brief puts what matters first, with no input', () => {
  const brief = dailyBrief({
    record,
    timetable: [{ day: 3, start: '09:00', end: '09:50', subject: 'DBMS', room: 'CR4' }, { day: 3, start: '11:00', end: '11:50', subject: 'Maths 3', room: 'CR2' }],
    tasks: [{ title: 'Old task', dueDate: '2026-12-20', completed: false }],
    today,
    nowMinutes: 10 * 60,
  });
  assert.equal(brief[0].id, 'attendance');
  assert.match(brief[0].text, /Maths 3 attendance is 70\.0%\. Attend the next 8 classes/);
  assert.ok(brief.some(i => i.id === 'class' && /Next at 11:00 am: Maths 3 in CR2/.test(i.text)));
  assert.ok(brief.some(i => i.id === 'exam' && /in 7 days/.test(i.text)));
  assert.ok(brief.some(i => i.id === 'tasks' && /overdue/.test(i.text)));
  assert.deepEqual(dailyBrief({ today }), []);
});

test('the revision plan comes from the datesheet and favours the weaker subject', () => {
  const plan = autoRevisionPlan({ record, today });
  const maths = plan.filter(t => t.subject === 'Maths 3');
  const dbms = plan.filter(t => t.subject === 'DBMS');
  assert.ok(maths.length > dbms.length, `${maths.length} > ${dbms.length}`);
  assert.ok(plan.some(t => t.title === 'Final review: Maths 3' && t.dueDate === '2026-12-29'));
  assert.ok(plan.every(t => t.dueDate >= today));
  const perDay = new Map();
  for (const t of plan) perDay.set(t.dueDate, (perDay.get(t.dueDate) ?? 0) + 1);
  assert.ok([...perDay.values()].every(n => n <= 2));
  assert.deepEqual(autoRevisionPlan({ record: null, today }), []);
});

test('Topper understands actions in plain words', () => {
  const pages = [{ href: '/timetable', label: 'Timetable', keywords: 'schedule class' }, { href: '/portal', label: 'My JIIT', keywords: 'attendance portal' }];
  assert.deepEqual(parseAction('add task finish DBMS lab record by friday', today, pages), { kind: 'task', title: 'finish DBMS lab record', dueDate: '2026-12-25' });
  assert.deepEqual(parseAction('remind me to pay hostel fees tomorrow', today, pages), { kind: 'task', title: 'pay hostel fees', dueDate: '2026-12-24' });
  assert.deepEqual(parseAction('Plan my revision', today, pages), { kind: 'plan' });
  assert.deepEqual(parseAction('set attendance target to 80%', today, pages), { kind: 'target', value: 80 });
  assert.deepEqual(parseAction('open timetable', today, pages), { kind: 'open', href: '/timetable', label: 'Timetable' });
  assert.deepEqual(parseAction('show my attendance', today, pages), { kind: 'open', href: '/portal', label: 'My JIIT' });
  assert.equal(parseAction('what is my attendance?', today, pages), null);
  assert.equal(parseAction('explain recursion', today, pages), null);
  assert.equal(parseDue('kal', today), '2026-12-24');
  assert.equal(parseDue('in 3 days', today), '2026-12-26');
  assert.equal(parseDue('wednesday', today), '2026-12-30');
});
