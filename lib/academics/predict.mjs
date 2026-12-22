/**
 * CGPA prediction for JIIT's 10-point, credit-weighted system.
 * CGPA = Σ(SGPA × graded credits) / Σ graded credits, which is the same as
 * weighting every subject's grade point by its credits. A plain average of
 * SGPAs is wrong whenever semesters carry different credits, so it is never used.
 */

/** JIIT letter grades and their points. */
export const GRADE_POINTS = { 'A+': 10, A: 9, 'B+': 8, B: 7, 'C+': 6, C: 5, D: 4, F: 0 };

const round2 = (n) => Math.round(n * 100) / 100;
const valid = (s) => Number.isFinite(s?.sgpa) && s.sgpa >= 0 && s.sgpa <= 10 && Number.isFinite(s?.credits) && s.credits > 0;

/** Exact CGPA from semester SGPAs and their graded credits. */
export function cgpaFrom(semesters) {
  const rows = (semesters ?? []).filter(valid);
  const credits = rows.reduce((sum, s) => sum + s.credits, 0);
  if (!credits) return null;
  return { cgpa: round2(rows.reduce((sum, s) => sum + s.sgpa * s.credits, 0) / credits), credits, semesters: rows.length };
}

/** SGPA from expected grades: subjects of { credits, grade } with grade a JIIT letter. */
export function sgpaFromGrades(subjects) {
  const rows = (subjects ?? []).filter(s => Number.isFinite(s?.credits) && s.credits > 0 && s.grade in GRADE_POINTS);
  const credits = rows.reduce((sum, s) => sum + s.credits, 0);
  if (!credits) return null;
  return { sgpa: round2(rows.reduce((sum, s) => sum + GRADE_POINTS[s.grade] * s.credits, 0) / credits), credits };
}

/** SGPA needed on average over the remaining credits to finish at `target`. */
export function requiredAverage({ cgpa, credits, target, remainingCredits }) {
  if (![cgpa, credits, target, remainingCredits].every(Number.isFinite) || remainingCredits <= 0 || credits < 0) return null;
  const needed = (target * (credits + remainingCredits) - cgpa * credits) / remainingCredits;
  return { required: round2(needed), achievable: needed <= 10, alreadyMet: needed <= 0 };
}

/**
 * Projects the final CGPA after `totalSemesters`.
 * - steady: every remaining semester at the credit-weighted average of the
 *   last (up to) three semesters;
 * - trend: the least-squares trend of all semesters, damped (at most ±0.25 a
 *   semester, and half the slope), clamped to 0–10;
 * - best / worst: every remaining semester at 10, or at the lowest SGPA so far.
 * Remaining semesters carry `creditsPerSemester` (default: the average so far).
 */
export function predictFinal({ semesters, totalSemesters = 8, creditsPerSemester } = {}) {
  const rows = (semesters ?? []).filter(valid).sort((a, b) => (a.semester ?? 0) - (b.semester ?? 0));
  const now = cgpaFrom(rows);
  if (!now) return null;
  const remaining = Math.max(0, totalSemesters - rows.length);
  const per = Number.isFinite(creditsPerSemester) && creditsPerSemester > 0 ? creditsPerSemester : now.credits / rows.length;
  const finish = (sgpas) => cgpaFrom([...rows, ...sgpas.map(sgpa => ({ sgpa, credits: per }))]).cgpa;

  const recent = rows.slice(-3);
  const steady = round2(recent.reduce((s, r) => s + r.sgpa * r.credits, 0) / recent.reduce((s, r) => s + r.credits, 0));

  let slope = 0;
  if (rows.length >= 2) {
    const xs = rows.map((_, i) => i);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = rows.reduce((a, r) => a + r.sgpa, 0) / rows.length;
    const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    slope = den ? xs.reduce((a, x, i) => a + (x - mx) * (rows[i].sgpa - my), 0) / den : 0;
    slope = Math.max(-0.25, Math.min(0.25, slope / 2));
  }
  const trendPath = Array.from({ length: remaining }, (_, i) => round2(Math.max(0, Math.min(10, steady + slope * (i + 1)))));
  const lowest = Math.min(...rows.map(r => r.sgpa));

  return {
    current: now.cgpa,
    completedCredits: now.credits,
    remainingSemesters: remaining,
    creditsPerSemester: round2(per),
    steadySgpa: steady,
    steady: remaining ? finish(Array(remaining).fill(steady)) : now.cgpa,
    trendPath,
    trend: remaining ? finish(trendPath) : now.cgpa,
    best: remaining ? finish(Array(remaining).fill(10)) : now.cgpa,
    worst: remaining ? finish(Array(remaining).fill(lowest)) : now.cgpa,
  };
}

/**
 * How each semester went against the student's own record: CGPA after each
 * semester, best and weakest, and the latest semester compared with the
 * average of the ones before it.
 */
export function semesterTrend(semesters) {
  const rows = (semesters ?? []).filter(s => Number.isFinite(s.sgpa) && s.credits > 0).sort((a, b) => a.semester - b.semester);
  let points = 0;
  let credits = 0;
  const running = rows.map(s => {
    points += s.sgpa * s.credits;
    credits += s.credits;
    return { semester: s.semester, sgpa: s.sgpa, credits: s.credits, cgpa: Math.round((points / credits) * 100) / 100 };
  });
  if (!running.length) return null;
  const best = running.reduce((a, b) => (b.sgpa > a.sgpa ? b : a));
  const weakest = running.reduce((a, b) => (b.sgpa < a.sgpa ? b : a));
  const latest = running[running.length - 1];
  const before = running.slice(0, -1);
  const previousAverage = before.length ? before.reduce((sum, s) => sum + s.sgpa, 0) / before.length : null;
  return {
    running,
    best,
    weakest,
    latest,
    change: previousAverage === null ? null : Math.round((latest.sgpa - previousAverage) * 100) / 100,
    credits,
  };
}
