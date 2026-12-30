'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { GRADE_POINTS, MARK_SCHEME, cgpaFrom, isLab, learnGrades, predictFinal, predictGradeAuto, predictSubjectGrade, type Grade } from '@/lib/academics/predict.mjs';
import { useJiitRecord, type JiitRecord } from '@/lib/client/jiit-record';
import { LineChart } from '@/components/ui/charts';

const SEMESTERS = 8;
const f2 = (x: number) => x.toFixed(2);
type MarkKey = (typeof MARK_SCHEME)[number]['key'];
type Sem = { semester: number; sgpa: number; credits: number };

/** Which mark a portal exam name stands for (T1, T2, T3 / end term, teacher assessment). */
function markKey(exam: string): MarkKey | null {
  const e = exam.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^(T1|TEST1|MID1)/.test(e)) return 't1';
  if (/^(T2|TEST2|MID2)/.test(e)) return 't2';
  if (/^(T3|TEST3|END|FINAL)/.test(e)) return 't3';
  if (/^(TA|TEACHER|ASSESS|INTERNAL|ATT)/.test(e)) return 'ta';
  return null;
}

/** This semester's subjects: registered subjects with credits, else the attendance list. */
function currentSubjects(record: JiitRecord | null) {
  const registered = record?.subjects?.list ?? [];
  if (registered.length) return registered.map(s => ({ code: s.code, name: s.name, credits: s.credits ?? (isLab(s.code, s.name) ? 1 : 4) }));
  return (record?.attendance?.subjects ?? []).map(s => ({ code: s.code, name: s.name, credits: isLab(s.code, s.name) ? 1 : 4 }));
}

/** Past semesters: JIIT's published results, else grade cards, else saved records. */
function pastSemesters(record: JiitRecord | null, fromRecords: Sem[]): Sem[] {
  const results = (record?.results?.semesters ?? []).flatMap(r => {
    const credits = r.credits ?? r.earnedCredits;
    return r.sgpa != null && credits ? [{ semester: r.semester, sgpa: r.sgpa, credits }] : [];
  });
  if (results.length) return results;
  const cards = (record?.gradeCards?.semesters ?? []).flatMap((card, i) => {
    const rows = card.subjects.filter(s => s.gradePoint != null && s.credits);
    const credits = rows.reduce((a, s) => a + (s.credits ?? 0), 0);
    return credits ? [{ semester: i + 1, sgpa: Math.round((rows.reduce((a, s) => a + (s.gradePoint ?? 0) * (s.credits ?? 0), 0) / credits) * 100) / 100, credits }] : [];
  });
  return cards.length ? cards : fromRecords;
}

/**
 * Predicts this semester's grades and the CGPA they lead to, with nothing to
 * fill in: subjects and credits come from the student's JIIT registration,
 * each grade is learnt from their own past grade cards and moves with every
 * mark JIIT publishes.
 */
export function CgpaPredictor({ fromRecords = [] }: { fromRecords?: Sem[] }) {
  const record = useJiitRecord();
  const past = useMemo(() => pastSemesters(record, fromRecords).sort((a, b) => a.semester - b.semester), [record, fromRecords]);

  const model = useMemo(() => {
    const cards = record?.gradeCards?.semesters ?? [];
    if (cards.length) return learnGrades(cards);
    const now = cgpaFrom(past);
    return now ? { overall: now.cgpa, theory: now.cgpa, lab: Math.min(10, now.cgpa + 0.6), areas: {}, subjects: 0, semesters: past.length } : null;
  }, [record?.gradeCards, past]);

  const subjects = currentSubjects(record).map(subject => {
    const parts = MARK_SCHEME.map(m => {
      const row = (record?.marks?.rows ?? []).find(r => (subject.code ? r.code === subject.code : r.subject === subject.name) && markKey(r.exam) === m.key && r.obtained != null && r.full);
      return { key: m.key, label: m.label, full: row?.full ?? m.full, obtained: row?.obtained ?? Number.NaN };
    });
    const fromMarks = predictSubjectGrade(parts);
    const auto = predictGradeAuto(subject, model, fromMarks);
    return { ...subject, parts, fromMarks, auto };
  });

  // Nothing is predicted until JIIT publishes at least one mark this semester. Once some are out, they lead,
  // and past grades only fill in the subjects whose marks are not out yet.
  const marksIn = subjects.some(s => s.fromMarks);
  const graded = marksIn ? subjects.filter(s => s.auto) : [];
  const waiting = graded.filter(s => !s.fromMarks).length;
  // Expected SGPA from each subject's expected points (more accurate than rounding to letters first), with a likely range.
  const gradedCredits = graded.reduce((n, s) => n + (s.credits > 0 ? s.credits : 0), 0);
  const expected = (pick: (s: (typeof graded)[number]) => number) => Math.round((graded.reduce((n, s) => n + (s.credits > 0 ? s.credits * pick(s) : 0), 0) / gradedCredits) * 100) / 100;
  const sgpa = gradedCredits ? { sgpa: expected(s => s.auto!.points), credits: gradedCredits } : null;
  const sgpaRange = gradedCredits ? { low: expected(s => GRADE_POINTS[s.auto!.low]), high: expected(s => GRADE_POINTS[s.auto!.high]) } : null;
  const now = cgpaFrom(past);
  const thisSem: Sem | null = sgpa ? { semester: (past.at(-1)?.semester ?? 0) + 1, sgpa: sgpa.sgpa, credits: sgpa.credits } : null;
  const after = thisSem ? cgpaFrom([...past, thisSem]) : null;
  const finish = thisSem ? predictFinal({ semesters: [...past, thisSem], totalSemesters: SEMESTERS }) : null;

  if (!record) {
    return (
      <section className="card stack cp-empty">
        <h2 className="row h4" style={{ gap: 8 }}><Sparkles size={18} aria-hidden="true" /> Your prediction appears here by itself</h2>
        <p className="small muted" style={{ margin: 0 }}>Connect your JIIT portal once. Your subjects, credits, past grade cards and marks sync in, and this page predicts every grade, your SGPA and your CGPA. Nothing to type.</p>
        <div><Link href="/portal" className="btn btn-brand">Connect JIIT portal</Link></div>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="card stack cp-hero" aria-labelledby="cp-hero">
        <h2 id="cp-hero" className="sr-only">Prediction</h2>
        <div className="cp-figures">
          {sgpa && <div><span className="small muted">SGPA this semester</span><strong>{f2(sgpa.sgpa)}</strong>{sgpaRange && sgpaRange.high - sgpaRange.low >= 0.1 && <span className="tiny muted">likely {f2(sgpaRange.low)} to {f2(sgpaRange.high)}</span>}</div>}
          {(after ?? now) && <div><span className="small muted">{after ? 'CGPA after this semester' : 'CGPA now'}</span><strong>{f2((after ?? now)!.cgpa)}</strong></div>}
          {finish && finish.remainingSemesters > 0 && <div><span className="small muted">CGPA at graduation, on this pace</span><strong>{f2(finish.trend)}</strong></div>}
        </div>
        {marksIn ? (
          <p className="small muted" style={{ margin: 0 }}>
            Predicted from this semester’s marks so far{model ? ', with your past grades filling in' : ''}.
            {waiting ? ` ${waiting} subject${waiting === 1 ? ' has' : 's have'} no marks out yet, so ${waiting === 1 ? 'it is' : 'they are'} estimated from your past grades.` : ''} It updates every time JIIT publishes marks.
          </p>
        ) : (
          <p className="stack stack-xs" style={{ margin: 0 }}>
            <strong>No result is out yet this semester.</strong>
            <span className="small muted">Your SGPA and CGPA prediction appears here by itself as soon as JIIT publishes your first marks.</span>
          </p>
        )}
      </section>

      {subjects.length > 0 && (
        <section className="card stack" aria-labelledby="cp-subjects">
          <h3 id="cp-subjects" className="h4">Predicted grades</h3>
          <ul className="cp-predictions">
            {subjects.map(s => {
              const written = s.parts.filter(p => Number.isFinite(p.obtained));
              return (
                <li key={s.code || s.name}>
                  <div className="cp-subject">
                    <strong className="truncate">{s.name}</strong>
                    <span className="tiny muted">
                      {s.credits} credit{s.credits === 1 ? '' : 's'}
                      {written.length ? ` · ${written.map(p => `${p.label} ${p.obtained}/${p.full}`).join(', ')}` : ' · no marks out yet'}
                      {s.fromMarks?.nextGrade ? ` · ${s.fromMarks.nextGrade.marks} more of ${s.fromMarks.nextGrade.outOf} for ${s.fromMarks.nextGrade.grade}` : ''}
                      {s.fromMarks && s.auto ? ` · ${s.auto.low === s.auto.high ? 'sure' : `likely ${s.auto.low} to ${s.auto.high}`}, ${s.auto.confidence} confidence` : ''}
                    </span>
                  </div>
                  {s.fromMarks && s.auto
                    ? <span className={`cp-grade-pill grade-${s.auto.grade.replace('+', 'p')}`} aria-label={`Predicted grade ${s.auto.grade}, ${GRADE_POINTS[s.auto.grade as Grade]} points`}>{s.auto.grade}</span>
                    : <span className="cp-grade-pill grade-na" aria-label="No marks out yet">—</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {past.length > 1 && (
        <section className="card stack" aria-labelledby="cp-trend">
          <h3 id="cp-trend" className="h4">Semester by semester</h3>
          <LineChart
            label="SGPA by semester, with this semester predicted"
            data={[...past, ...(thisSem ? [thisSem] : [])].map(r => ({ label: `Sem ${r.semester}${thisSem && r === thisSem ? '*' : ''}`, value: r.sgpa }))}
            min={Math.max(0, Math.floor(Math.min(...past.map(r => r.sgpa), thisSem?.sgpa ?? 10) - 1))}
            max={10}
            height={180}
          />
        </section>
      )}

      <p className="tiny muted" style={{ margin: 0 }}>An estimate: JIIT grades relatively, so real cut-offs move with your class.</p>
    </div>
  );
}
