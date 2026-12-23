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

/**
 * JIIT's usual weightage for a theory subject: T1 15, T2 25, T3 (end term) 35
 * and teacher assessment 25, out of 100. Students can change it per subject.
 */
export const MARK_SCHEME = [
  { key: 't1', label: 'T1', full: 15 },
  { key: 't2', label: 'T2', full: 25 },
  { key: 't3', label: 'T3', full: 35 },
  { key: 'ta', label: 'TA', full: 25 },
];

/**
 * Estimated percentage needed for each grade. JIIT grades relatively, so the
 * real cut-offs move with how the class does; these are a typical spread.
 */
export const GRADE_CUTOFFS = [['A+', 85], ['A', 75], ['B+', 65], ['B', 55], ['C+', 47], ['C', 40], ['D', 35], ['F', 0]];

/**
 * Expected grade points for a final percentage, on a smooth scale. Each
 * grade line sits halfway between two grades' points (85% is 9.5), so the
 * nearest grade always agrees with the cut-offs, while 84% (near the A+ line)
 * still counts for more than 76%. Below the pass line it is 0.
 */
export function pointsForPercent(percent, cutoffs = GRADE_CUTOFFS) {
  if (!Number.isFinite(percent)) return null;
  const anchors = cutoffs.filter(([g]) => g !== 'F').map(([g, min]) => [min, GRADE_POINTS[g] - 0.5]).sort((x, y) => x[0] - y[0]);
  if (!anchors.length || percent < anchors[0][0]) return 0;
  anchors.push([anchors[anchors.length - 1][0] + 10, 10]);
  for (let i = anchors.length - 1; i > 0; i -= 1) {
    const [x0, y0] = anchors[i - 1], [x1, y1] = anchors[i];
    if (percent >= x1) return y1;
    if (percent >= x0) return round2(y0 + ((percent - x0) / (x1 - x0)) * (y1 - y0));
  }
  return anchors[0][1];
}

/** The grade a final percentage would most likely earn. */
export function gradeForPercent(percent, cutoffs = GRADE_CUTOFFS) {
  if (!Number.isFinite(percent)) return null;
  return (cutoffs.find(([, min]) => percent >= min) ?? cutoffs[cutoffs.length - 1])[0];
}

/**
 * Predicts a subject's grade from the marks entered so far. Components not yet
 * written are assumed to go the way the written ones did, so the prediction
 * moves the moment a mark is typed. Returns null when no marks are in.
 * @param {Array<{ obtained: number, full: number }>} components
 */
export function predictSubjectGrade(components, cutoffs = GRADE_CUTOFFS) {
  const done = (components ?? []).filter(c => Number.isFinite(c?.obtained) && Number.isFinite(c?.full) && c.full > 0 && c.obtained >= 0);
  if (!done.length) return null;
  const obtained = done.reduce((s, c) => s + Math.min(c.obtained, c.full), 0);
  const full = done.reduce((s, c) => s + c.full, 0);
  const total = (components ?? []).reduce((s, c) => s + (Number.isFinite(c?.full) && c.full > 0 ? c.full : 0), 0) || full;
  const pace = (obtained / full) * 100;
  const complete = full >= total;
  const grade = gradeForPercent(pace, cutoffs);
  const index = cutoffs.findIndex(([g]) => g === grade);
  // How many more marks (out of what's left) lift it to the next grade up.
  const up = index > 0 ? cutoffs[index - 1] : null;
  const left = total - full;
  const needForUp = up ? Math.max(0, Math.ceil((up[1] / 100) * total - obtained)) : null;
  return {
    percent: round2(pace),
    obtained: round2(obtained),
    full,
    total,
    complete,
    grade,
    nextGrade: up && !complete && needForUp !== null && needForUp <= left ? { grade: up[0], marks: needForUp, outOf: left } : null,
  };
}

/** Labs and projects: JIIT codes with B15/B17, or "lab" in the name. */
export const isLab = (code = '', name = '') => /B1[57]/i.test(code) || /\blab(oratory)?\b|\bproject\b|\bworkshop\b/i.test(name);

/** The subject area in a JIIT code, e.g. CI in 15B11CI312 (CS & IT), MA, PH, EC, HS. */
export const subjectArea = (code = '') => code.toUpperCase().match(/B\d\d([A-Z]{2})/)?.[1] ?? null;

const nearestGrade = (gp) => Object.entries(GRADE_POINTS).reduce((best, [g, p]) => (Math.abs(p - gp) < Math.abs(GRADE_POINTS[best] - gp) ? g : best), 'A+');

/**
 * Learns how a student does from their own grade cards: a recency-weighted
 * average grade point for theory and for labs, and per subject area (CS,
 * maths, physics...). Areas with few subjects lean on the student's overall
 * average (shrinkage), so one odd grade doesn't swing a prediction.
 * @param {Array<{ subjects: Array<{ code: string, name: string, gradePoint: number|null, credits: number|null }> }>} semesters oldest first
 */
export function learnGrades(semesters) {
  const rows = [];
  (semesters ?? []).forEach((sem, i) => {
    for (const s of sem?.subjects ?? []) {
      if (!Number.isFinite(s?.gradePoint) || s.gradePoint < 0 || s.gradePoint > 10) continue;
      const credits = Number.isFinite(s.credits) && s.credits > 0 ? s.credits : 1;
      rows.push({ gp: s.gradePoint, w: credits * (1 + i * 0.5), lab: isLab(s.code, s.name), area: subjectArea(s.code) });
    }
  });
  if (!rows.length) return null;
  const mean = (list) => {
    const w = list.reduce((a, r) => a + r.w, 0);
    return w ? { gp: list.reduce((a, r) => a + r.gp * r.w, 0) / w, n: list.length } : null;
  };
  const overall = mean(rows);
  const theory = mean(rows.filter(r => !r.lab));
  const lab = mean(rows.filter(r => r.lab));
  const areas = {};
  for (const area of new Set(rows.map(r => r.area).filter(Boolean))) areas[area] = mean(rows.filter(r => r.area === area && !r.lab));
  // How much this student's grades vary: the uncertainty of a history-only prediction.
  const w = rows.reduce((a, r) => a + r.w, 0);
  const spread = Math.sqrt(rows.reduce((a, r) => a + r.w * (r.gp - overall.gp) ** 2, 0) / w);
  return { overall: overall.gp, theory: theory?.gp ?? overall.gp, lab: lab?.gp ?? overall.gp, areas, subjects: rows.length, semesters: (semesters ?? []).length, spread: Math.max(0.5, Math.min(2.5, spread || 1)) };
}

/**
 * Predicts a subject's grade with no input: from the learnt history, and,
 * once marks are in, increasingly from the marks (their weight is the share
 * of the subject's marks already written).
 * @param {{ code?: string, name?: string }} subject
 * @param {ReturnType<typeof learnGrades>} model
 * @param {ReturnType<typeof predictSubjectGrade>} [fromMarks]
 */
export function predictGradeAuto(subject, model, fromMarks = null) {
  const lab = isLab(subject?.code, subject?.name);
  let prior = null;
  if (model) {
    const base = lab ? model.lab : model.theory;
    const area = !lab ? model.areas?.[subjectArea(subject?.code)] : null;
    // Shrink the subject area's average towards the overall one: k = 3 subjects.
    prior = area ? (area.gp * area.n + base * 3) / (area.n + 3) : base;
  }
  if (!fromMarks && prior === null) return null;
  const histSd = model?.spread ?? 1;
  const result = (gp, sd, source) => {
    const points = round2(Math.max(0, Math.min(10, gp)));
    return {
      grade: nearestGrade(points), points, source,
      low: nearestGrade(Math.max(0, points - sd)), high: nearestGrade(Math.min(10, points + sd)),
      confidence: sd < 0.6 ? 'high' : sd < 1.1 ? 'medium' : 'low',
    };
  };
  // History only: fewer past grades, less certain.
  if (!fromMarks) return result(prior, histSd * (model.subjects >= 12 ? 1 : 1.3), 'history');
  const share = Math.min(1, fromMarks.full / (fromMarks.total || fromMarks.full));
  const marksGp = pointsForPercent(fromMarks.percent);
  // Marks still to be written can go either way: about 12 percentage points, roughly 1.2 grade points, for a whole subject.
  const marksSd = fromMarks.complete ? 0.15 : 1.2 * Math.sqrt(1 - share);
  if (prior === null) return result(marksGp, marksSd, 'marks');
  // One test is a real signal but not the whole subject: weight grows faster than the share written.
  const w = fromMarks.complete ? 1 : share ** 0.7;
  const gp = w * marksGp + (1 - w) * prior;
  // Cautious: the two sources are not independent (a weak start often means a weak subject).
  return result(gp, w * marksSd + (1 - w) * histSd, 'both');
}
