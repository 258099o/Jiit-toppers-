/**
 * The student's own data, written as short plain facts Topper can answer
 * from: attendance with what can be skipped, the datesheet, marks, SGPA and
 * CGPA, the timetable and open study tasks. Built in the student's browser
 * from what this device already holds, and sent with a question only when
 * the question is about it. Pure functions, so tests and the server agree.
 */
import { calculateAttendance, calculateSkippableClasses } from '../academic-calculations.mjs';
import { cgpaFrom, GRADE_POINTS, isLab, learnGrades, MARK_SCHEME, predictGradeAuto, predictSubjectGrade } from '../academics/predict.mjs';
import { forecastAttendance } from '../attendance/forecast.mjs';
import { autoRevisionPlan } from './brief.mjs';

/** Each subject's attendance projected to semester end from the sync history. */
function attendanceOutlook(history, today, target) {
  if (!history?.days) return [];
  const dates = Object.keys(history.days).sort();
  const keys = new Set(dates.flatMap(d => Object.keys(history.days[d])));
  const rows = [...keys].flatMap(key => {
    const series = dates.flatMap(date => (history.days[date][key] ? [{ date, attended: history.days[date][key][0], held: history.days[date][key][1] }] : []));
    const f = forecastAttendance(series, { today, target });
    return f && f.classesLeft > 0 ? [`- ${history.days[dates.at(-1)]?.[key]?.[2] ?? key}: heading for ${f.projected}% by semester end (attending ${f.rate}% lately)${f.onTrack ? '' : f.needOfLeft?.possible ? `, needs ${f.needOfLeft.attend} of the next ${f.needOfLeft.outOf} classes` : ', target out of reach'}`] : [];
  });
  return rows.length ? ['Attendance projection to semester end:', ...rows] : [];
}

/** Which part of the marks scheme an exam name is (T1, T2, T3 or TA). */
function markKey(exam) {
  const e = String(exam ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^(T1|TEST1|MID1)/.test(e)) return 't1';
  if (/^(T2|TEST2|MID2)/.test(e)) return 't2';
  if (/^(T3|TEST3|END|FINAL)/.test(e)) return 't3';
  if (/^(TA|TEACHER|ASSESS|INTERNAL|ATT)/.test(e)) return 'ta';
  return null;
}

/** This semester's predicted grades: learnt from past grade cards and this semester's marks so far. */
function predictedGrades(record) {
  const cards = record?.gradeCards?.semesters ?? [];
  const subjects = record?.subjects?.list?.length ? record.subjects.list : (record?.attendance?.subjects ?? []).map(s => ({ code: s.code, name: s.name, credits: null }));
  const marks = record?.marks?.rows ?? [];
  if (!subjects.length) return [];
  // No prediction until JIIT publishes at least one mark this semester.
  if (!marks.length) return ['No marks are out yet this semester, so there is no grade, SGPA or CGPA prediction for it yet. It appears once the first marks (usually T1) are published.'];
  const model = cards.length ? learnGrades(cards) : null;
  const rows = subjects.map(s => {
    const parts = MARK_SCHEME.map(m => {
      const row = marks.find(r => (s.code ? r.code === s.code : r.subject === s.name) && markKey(r.exam) === m.key && r.obtained != null && r.full);
      return { full: row?.full ?? m.full, obtained: row?.obtained ?? Number.NaN };
    });
    const fromMarks = predictSubjectGrade(parts);
    return { ...s, credits: s.credits ?? (isLab(s.code, s.name) ? 1 : 4), fromMarks, auto: predictGradeAuto(s, model, fromMarks) };
  }).filter(s => s.auto);
  const credits = rows.reduce((n, r) => n + r.credits, 0);
  const sgpa = credits ? { sgpa: rows.reduce((n, r) => n + r.auto.points * r.credits, 0) / credits, credits } : null;
  const low = credits ? rows.reduce((n, r) => n + GRADE_POINTS[r.auto.low] * r.credits, 0) / credits : null;
  const high = credits ? rows.reduce((n, r) => n + GRADE_POINTS[r.auto.high] * r.credits, 0) / credits : null;
  const past = (record?.results?.semesters ?? []).flatMap(r => (r.sgpa != null && (r.credits ?? r.earnedCredits) ? [{ sgpa: r.sgpa, credits: r.credits ?? r.earnedCredits }] : []));
  const after = sgpa ? cgpaFrom([...past, { sgpa: sgpa.sgpa, credits: sgpa.credits }]) : null;
  return [
    `Predicted grades this semester (an estimate from ${model ? `${model.subjects} past grades` : 'no past grades'}${marks.length ? ' and this semester’s marks' : ''}; JIIT grades relatively):`,
    ...rows.map(s => `- ${s.name}: ${s.auto.grade}${s.fromMarks ? '' : ' (no marks out yet; estimated from past grades)'}${s.auto.low !== s.auto.high ? ` (likely ${s.auto.low} to ${s.auto.high})` : ''}, ${s.auto.confidence} confidence`),
    ...(sgpa ? [`Predicted SGPA ${sgpa.sgpa.toFixed(2)}${low !== null && high !== null && high - low >= 0.1 ? ` (likely ${low.toFixed(2)} to ${high.toFixed(2)})` : ''}${after ? `, CGPA after this semester ${after.cgpa.toFixed(2)}` : ''}.`] : []),
  ];
}

const ABOUT_ME = /\b(my|me|mine|i|am|should|can)\b.*\b(attendance|bunk|skip|miss|absent|present|percent|%|marks?|scores?|sgpa|cgpa|gpa|grades?|results?|exams?|datesheet|date sheet|paper|seat|room|venue|t1|t2|t3|end ?sem|timetable|class(es)?|lectures?|labs?|tutorials?|next|today|tomorrow|tasks?|to ?do|plan|subjects?|weak|lowest|worst|best|short|debar|detain)\b|\b(attendance|bunk|sgpa|cgpa|datesheet|date sheet|timetable|my marks|my results|my exams|next class|kitna|kab hai|predict|will i get|expected grade)\b/i;

/** Whether a question is about the student's own record, classes or plans. */
export function aboutMyData(question) {
  return ABOUT_ME.test(String(question ?? ''));
}

const DAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pct = n => `${Math.round(n * 10) / 10}%`;

/**
 * @param {{
 *   record?: { name?: string, attendance?: { savedAt: string, subjects: Array<{ name: string, code: string, held: number|null, attended: number|null, percentage: number|null }> }, exams?: { savedAt: string, events: Array<{ name: string, slots: Array<{ name: string, code: string, date: string|null, start: string|null, room: string|null, seat: string|null }> }> }, marks?: { savedAt: string, rows: Array<{ code: string, subject: string, exam: string, obtained: number|null, full: number|null }> }, results?: { savedAt: string, semesters: Array<{ semester: number, sgpa: number|null, cgpa: number|null }> } } | null,
 *   timetable?: Array<{ day: number, start: string, end: string, subject: string, kind: string, room?: string }>,
 *   tasks?: Array<{ title: string, dueDate: string, completed: boolean }>,
 *   today: string,
 *   target?: number,
 * }} input
 * @returns {string} Facts, one per line, at most about 6000 characters; '' when there are none.
 */
export function myDataFacts({ record, timetable = [], tasks = [], history = null, today, target = 75 }) {
  const lines = [];
  const att = record?.attendance;
  if (att?.subjects?.length) {
    lines.push(`Attendance ${att.source === 'import' ? 'the student imported, not checked with JIIT' : 'from the JIIT portal'} (saved ${att.savedAt.slice(0, 10)}), target ${target}%:`);
    const rows = att.subjects
      .filter(s => s.held != null && s.attended != null && s.held > 0)
      .sort((a, b) => (a.attended / a.held) - (b.attended / b.held));
    for (const s of rows) {
      const share = (s.attended / s.held) * 100;
      const skip = calculateSkippableClasses({ held: s.held, attended: s.attended, target });
      const need = calculateAttendance({ held: s.held, attended: s.attended, target }).classesNeeded;
      const advice = share >= target ? `can miss ${skip ?? 0} more and stay at ${target}%` : `below ${target}%: attend the next ${need ?? '?'} in a row to reach it`;
      lines.push(`- ${s.name}${s.code ? ` (${s.code})` : ''}: ${pct(share)} (${s.attended}/${s.held}), ${advice}`);
    }
    for (const s of att.subjects.filter(s => !(s.held > 0))) lines.push(`- ${s.name}: no classes counted yet${s.percentage != null ? ` (portal shows ${pct(s.percentage)})` : ''}`);
  }
  const upcoming = (record?.exams?.events ?? [])
    .flatMap(e => e.slots.map(slot => ({ ...slot, event: e.name })))
    .filter(s => s.date && s.date >= today)
    .sort((a, b) => `${a.date}${a.start ?? ''}`.localeCompare(`${b.date}${b.start ?? ''}`))
    .slice(0, 12);
  if (upcoming.length) {
    lines.push(record.exams.source === 'import' ? 'Upcoming exams from a datesheet the student imported, not checked with JIIT:' : 'Upcoming exams from the JIIT datesheet:');
    for (const s of upcoming) lines.push(`- ${s.date}${s.start ? ` ${s.start}` : ''}: ${s.name}${s.code ? ` (${s.code})` : ''}, ${s.event}${s.room ? `, room ${s.room}` : ''}${s.seat ? `, seat ${s.seat}` : ''}`);
  }
  const marks = record?.marks?.rows ?? [];
  if (marks.length) {
    lines.push(`Marks this semester (${record.marks.source === 'import' ? 'imported by the student, not checked with JIIT, ' : ''}saved ${record.marks.savedAt.slice(0, 10)}):`);
    for (const m of marks.slice(0, 40)) lines.push(`- ${m.subject} ${m.exam}: ${m.obtained ?? '?'}${m.full != null ? `/${m.full}` : ''}`);
  }
  const sems = (record?.results?.semesters ?? []).filter(s => s.sgpa != null || s.cgpa != null);
  if (sems.length) lines.push(`Results${record.results.source === 'import' ? ' (imported by the student)' : ''}: ${sems.map(s => `semester ${s.semester} SGPA ${s.sgpa ?? '?'}, CGPA ${s.cgpa ?? '?'}`).join('; ')}.`);
  lines.push(...predictedGrades(record));
  lines.push(...attendanceOutlook(history, today, target));
  const plan = autoRevisionPlan({ record, today });
  if (plan.length) lines.push(`An automatic revision plan from the datesheet is ready (${plan.length} sessions); the student can say "plan my revision" to add it.`);
  if (timetable.length) {
    lines.push('Weekly timetable (saved on this device):');
    const sorted = [...timetable].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
    for (const c of sorted.slice(0, 60)) lines.push(`- ${DAY[c.day] ?? c.day} ${c.start}-${c.end}: ${c.subject} ${c.kind}${c.room ? `, ${c.room}` : ''}`);
  }
  const open = tasks.filter(t => !t.completed).sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9')).slice(0, 15);
  if (open.length) {
    lines.push('Open study tasks:');
    for (const t of open) lines.push(`- ${t.title}${t.dueDate ? `, due ${t.dueDate}` : ''}`);
  }
  let text = lines.join('\n');
  if (text.length > 6000) text = `${text.slice(0, 5990)}\n…`;
  return text;
}
