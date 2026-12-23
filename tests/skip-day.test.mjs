import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSubject, skipDay } from '../lib/attendance/skip-day.mjs';

const rows = [
  { key: '15B11CI311', name: 'Data Structures', held: 40, attended: 36 },
  { key: '15B11MA301', name: 'Probability and Statistics', held: 40, attended: 30 },
];

test('matches by code, by code suffix, then by name', () => {
  assert.equal(matchSubject({ code: '15B11CI311', subject: '' }, rows).name, 'Data Structures');
  assert.equal(matchSubject({ code: 'CI311', subject: '' }, rows).name, 'Data Structures');
  assert.equal(matchSubject({ code: '', subject: 'probability & statistics' }, rows).key, '15B11MA301');
  assert.equal(matchSubject({ code: '', subject: 'Physics' }, rows), null);
});

test('a day is risky when any class would drop below target', () => {
  const r = skipDay([
    { code: 'CI311', subject: 'DS' }, { code: 'CI311', subject: 'DS' }, { code: 'MA301', subject: 'Prob' },
  ], rows, 75);
  assert.equal(r.verdict, 'risky');
  const ds = r.subjects.find(s => s.code === 'CI311');
  assert.equal(ds.classes, 2);
  assert.equal(Math.round(ds.after * 10) / 10, 85.7); // 36/42
  assert.equal(r.subjects.find(s => s.code === 'MA301').safe, false); // 30/41
});

test('safe, partly known and no classes', () => {
  assert.equal(skipDay([{ code: 'CI311', subject: '' }], rows).verdict, 'safe');
  assert.equal(skipDay([{ code: 'CI311', subject: '' }, { code: '', subject: 'Physics' }], rows).verdict, 'partly-known');
  assert.equal(skipDay([], rows).verdict, 'no-classes');
});
