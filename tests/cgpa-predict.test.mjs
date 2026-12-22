import test from 'node:test';
import assert from 'node:assert/strict';
import { cgpaFrom, predictFinal, requiredAverage, sgpaFromGrades } from '../lib/academics/predict.mjs';

test('CGPA is credit-weighted, not a plain average of SGPAs', () => {
  // (9 × 20 + 7 × 26) / 46 = 7.869…; the plain average would be 8.
  assert.deepEqual(cgpaFrom([{ sgpa: 9, credits: 20 }, { sgpa: 7, credits: 26 }]), { cgpa: 7.87, credits: 46, semesters: 2 });
  assert.equal(cgpaFrom([{ sgpa: 11, credits: 20 }]), null);
});

test('SGPA from expected JIIT grades', () => {
  // (10×4 + 9×4 + 8×3 + 0×1) / 12 = 8.33
  assert.deepEqual(sgpaFromGrades([{ credits: 4, grade: 'A+' }, { credits: 4, grade: 'A' }, { credits: 3, grade: 'B+' }, { credits: 1, grade: 'F' }]), { sgpa: 8.33, credits: 12 });
  assert.equal(sgpaFromGrades([{ credits: 4, grade: 'Z' }]), null);
});

test('required average SGPA over the remaining credits', () => {
  // 8.0 over 100 credits, target 8.5 over 200 → need 9.0 on the other 100.
  assert.deepEqual(requiredAverage({ cgpa: 8, credits: 100, target: 8.5, remainingCredits: 100 }), { required: 9, achievable: true, alreadyMet: false });
  assert.equal(requiredAverage({ cgpa: 6, credits: 150, target: 9.5, remainingCredits: 25 }).achievable, false);
});

test('prediction ranges bracket the steady projection and keep credits weighted', () => {
  const p = predictFinal({ semesters: [{ semester: 1, sgpa: 7, credits: 22 }, { semester: 2, sgpa: 7.6, credits: 24 }, { semester: 3, sgpa: 8.2, credits: 24 }], totalSemesters: 8 });
  assert.equal(p.remainingSemesters, 5);
  assert.ok(p.worst <= p.steady && p.steady <= p.best);
  assert.ok(p.trend > p.steady, 'an upward trend projects above steady');
  assert.ok(p.trendPath.every(s => s <= 10));
  assert.equal(p.best <= 10, true);
  // Final semester done: everything equals the current CGPA.
  const done = predictFinal({ semesters: Array.from({ length: 8 }, (_, i) => ({ semester: i + 1, sgpa: 8, credits: 24 })) });
  assert.equal(done.steady, 8);
  assert.equal(done.best, 8);
});

test('semester trend: running CGPA, best and weakest, latest against earlier average', async () => {
  const { semesterTrend } = await import('../lib/academics/predict.mjs');
  const t = semesterTrend([
    { semester: 2, sgpa: 7, credits: 20 },
    { semester: 1, sgpa: 8, credits: 20 },
    { semester: 3, sgpa: 9, credits: 20 },
  ]);
  assert.deepEqual(t.running.map(r => r.cgpa), [8, 7.5, 8]);
  assert.equal(t.best.semester, 3);
  assert.equal(t.weakest.semester, 2);
  assert.equal(t.change, 1.5);
  assert.equal(t.credits, 60);
  assert.equal(semesterTrend([]), null);
});
