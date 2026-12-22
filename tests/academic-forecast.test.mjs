import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCgpaTrend, calculateRequiredSgpa, calculateSkippableClasses } from '../lib/academic-calculations.mjs';

test('skippable classes keep attendance at or above the target', () => {
  // 31/40 = 77.5%. Missing 1 more -> 31/41 = 75.6%; missing 2 -> 31/42 = 73.8%.
  assert.equal(calculateSkippableClasses({ held: 40, attended: 31, target: 75 }), 1);
  assert.equal(calculateSkippableClasses({ held: 40, attended: 30, target: 75 }), 0);
  assert.equal(calculateSkippableClasses({ held: 40, attended: 20, target: 75 }), 0);
  assert.equal(calculateSkippableClasses({ held: 0, attended: 0, target: 75 }), 0);
  assert.equal(calculateSkippableClasses({ held: 100, attended: 100, target: 75 }), 33);
});

test('skippable classes reject impossible input', () => {
  assert.equal(calculateSkippableClasses({ held: 10, attended: 11, target: 75 }), null);
  assert.equal(calculateSkippableClasses({ held: -1, attended: 0, target: 75 }), null);
  assert.equal(calculateSkippableClasses({ held: 10, attended: 5, target: 101 }), null);
  assert.equal(calculateSkippableClasses({ held: 10, attended: 5, target: 0 }), null);
});

test('required SGPA solves the credit-weighted CGPA equation', () => {
  const result = calculateRequiredSgpa({ currentCgpa: 8, completedCredits: 60, targetCgpa: 8.5, upcomingCredits: 20 });
  assert.deepEqual(result, { required: 10, achievable: true, alreadyMet: false });

  const unreachable = calculateRequiredSgpa({ currentCgpa: 7, completedCredits: 100, targetCgpa: 9, upcomingCredits: 20 });
  assert.equal(unreachable?.achievable, false);
  assert.ok((unreachable?.required ?? 0) > 10);

  const met = calculateRequiredSgpa({ currentCgpa: 9.5, completedCredits: 100, targetCgpa: 7.5, upcomingCredits: 20 });
  assert.equal(met?.alreadyMet, true);
});

test('required SGPA validates ranges', () => {
  assert.equal(calculateRequiredSgpa({ currentCgpa: 11, completedCredits: 20, targetCgpa: 8, upcomingCredits: 20 }), null);
  assert.equal(calculateRequiredSgpa({ currentCgpa: 8, completedCredits: -1, targetCgpa: 8, upcomingCredits: 20 }), null);
  assert.equal(calculateRequiredSgpa({ currentCgpa: 8, completedCredits: 20, targetCgpa: 8, upcomingCredits: 0 }), null);
});

test('CGPA trend accumulates credit-weighted averages and skips invalid terms', () => {
  const trend = buildCgpaTrend([
    { label: 'Sem 1', credits: 20, sgpa: 8 },
    { label: 'Sem 2', credits: 0, sgpa: 9 },
    { label: 'Sem 3', credits: 20, sgpa: 9 },
    { label: 'Sem 4', credits: 10, sgpa: 11 },
  ]);
  assert.deepEqual(trend, [
    { label: 'Sem 1', sgpa: 8, cgpa: 8 },
    { label: 'Sem 3', sgpa: 9, cgpa: 8.5 },
  ]);
});
