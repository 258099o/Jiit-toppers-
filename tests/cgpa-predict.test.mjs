import test from 'node:test';
import assert from 'node:assert/strict';
import { cgpaFrom, predictFinal, requiredAverage, sgpaFromGrades } from '../lib/academics/predict.mjs';
import { gradeForPercent, predictSubjectGrade } from '../lib/academics/predict.mjs';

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

test('grades are predicted from marks as soon as they are typed', () => {
  // Only T1 in: 12/15 = 80% so far, on course for an A.
  const early = predictSubjectGrade([{ obtained: 12, full: 15 }, { obtained: NaN, full: 25 }, { obtained: NaN, full: 35 }, { obtained: NaN, full: 25 }]);
  assert.equal(early.grade, 'A');
  assert.equal(early.percent, 80);
  assert.equal(early.complete, false);
  // 85 of 100 needed for A+: 73 more of the 85 marks still to come.
  assert.deepEqual(early.nextGrade, { grade: 'A+', marks: 73, outOf: 85 });
  // All in: 14 + 20 + 25 + 22 = 81.
  const done = predictSubjectGrade([{ obtained: 14, full: 15 }, { obtained: 20, full: 25 }, { obtained: 25, full: 35 }, { obtained: 22, full: 25 }]);
  assert.equal(done.grade, 'A');
  assert.equal(done.complete, true);
  assert.equal(done.nextGrade, null);
  assert.equal(predictSubjectGrade([{ obtained: NaN, full: 15 }]), null);
  assert.equal(gradeForPercent(34), 'F');
  assert.equal(gradeForPercent(90), 'A+');
});

test('grades are learnt from the student\'s own history, with no input', async () => {
  const { learnGrades, predictGradeAuto, predictSubjectGrade: fromMarks } = await import('../lib/academics/predict.mjs');
  const history = [
    { subjects: [
      { code: '15B11CI111', name: 'Software Development Fundamentals', gradePoint: 10, credits: 4 },
      { code: '15B11MA111', name: 'Mathematics 1', gradePoint: 7, credits: 4 },
      { code: '15B11PH111', name: 'Physics 1', gradePoint: 7, credits: 4 },
      { code: '15B17CI171', name: 'SDF Lab', gradePoint: 10, credits: 1 },
    ] },
    { subjects: [
      { code: '15B11CI211', name: 'Data Structures', gradePoint: 9, credits: 4 },
      { code: '15B11MA211', name: 'Mathematics 2', gradePoint: 7, credits: 4 },
      { code: '15B17CI271', name: 'DS Lab', gradePoint: 9, credits: 1 },
    ] },
  ];
  const model = learnGrades(history);
  assert.equal(model.semesters, 2);
  // Strong in CS, weaker in maths: the same student gets different predictions.
  const cs = predictGradeAuto({ code: '15B11CI312', name: 'DBMS' }, model);
  const maths = predictGradeAuto({ code: '15B11MA311', name: 'Mathematics 3' }, model);
  assert.equal(cs.source, 'history');
  assert.ok(cs.points > maths.points, `${cs.points} > ${maths.points}`);
  assert.equal(predictGradeAuto({ code: '15B17CI371', name: 'DBMS Lab' }, model).grade, 'A');
  // Marks take over as they come in: all marks written means marks decide.
  const full = fromMarks([{ obtained: 14, full: 15 }, { obtained: 24, full: 25 }, { obtained: 33, full: 35 }, { obtained: 24, full: 25 }]);
  assert.equal(predictGradeAuto({ code: '15B11MA311' }, model, full).grade, 'A+');
  assert.equal(predictGradeAuto({ code: 'X' }, null), null);
});

test('smooth grade points, ranges and confidence', async () => {
  const { pointsForPercent, predictGradeAuto, predictSubjectGrade, learnGrades } = await import('../lib/academics/predict.mjs');
  assert.equal(pointsForPercent(80), 9);
  assert.equal(pointsForPercent(95), 10);
  assert.ok(pointsForPercent(84) > pointsForPercent(76), 'near the A+ line counts for more');
  assert.equal(pointsForPercent(30), 0);
  for (const [pct, g] of [[86, 'A+'], [84, 'A'], [75, 'A'], [74, 'B+'], [47, 'C+'], [36, 'D']]) {
    const pts = pointsForPercent(pct);
    const nearest = Object.entries({ 'A+': 10, A: 9, 'B+': 8, B: 7, 'C+': 6, C: 5, D: 4, F: 0 }).reduce((b, [k, v]) => (Math.abs(v - pts) < Math.abs({ 'A+': 10, A: 9, 'B+': 8, B: 7, 'C+': 6, C: 5, D: 4, F: 0 }[b] - pts) ? k : b), 'A+');
    assert.equal(nearest, g, `${pct}% -> ${pts}`);
  }
  const model = learnGrades([{ subjects: [
    { code: '15B11CI111', name: 'A', gradePoint: 8, credits: 4 }, { code: '15B11MA111', name: 'B', gradePoint: 8, credits: 4 },
    { code: '15B11PH111', name: 'C', gradePoint: 7, credits: 4 }, { code: '15B11EC111', name: 'D', gradePoint: 9, credits: 4 },
  ] }]);
  const history = predictGradeAuto({ code: '15B11CI312' }, model);
  // T1 only (20 of 100), and strong: pulls up, but not all the way.
  const t1 = predictSubjectGrade([{ obtained: 19, full: 20 }, { obtained: Number.NaN, full: 20 }, { obtained: Number.NaN, full: 35 }, { obtained: Number.NaN, full: 25 }]);
  const early = predictGradeAuto({ code: '15B11CI312' }, model, t1);
  assert.ok(early.points > history.points && early.points < 10, `${history.points} < ${early.points} < 10`);
  // Every mark in: narrow range, high confidence.
  const done = predictSubjectGrade([{ obtained: 18, full: 20 }, { obtained: 18, full: 20 }, { obtained: 32, full: 35 }, { obtained: 24, full: 25 }]);
  const late = predictGradeAuto({ code: '15B11CI312' }, model, done);
  assert.equal(late.confidence, 'high');
  assert.equal(late.low, late.high);
  assert.notEqual(early.confidence, 'high');
});
