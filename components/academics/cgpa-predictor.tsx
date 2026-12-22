'use client';

import { useMemo } from 'react';
import { Plus, Sparkles, Trash2, TrendingUp } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { GRADE_POINTS, cgpaFrom, predictFinal, requiredAverage, sgpaFromGrades, type Grade, semesterTrend } from '@/lib/academics/predict.mjs';
import { LineChart } from '@/components/ui/charts';

export const CGPA_PLANNER_KEY = 'jiit-toppers:cgpa-planner:v1';
const GRADES = Object.keys(GRADE_POINTS) as Grade[];
const SEMESTERS = 8;

type Row = { sgpa: string; credits: string };
type Subject = { name: string; credits: string; grade: Grade };
type Plan = { semesters: Row[]; subjects: Subject[]; target: string; creditsNeeded?: string };

const EMPTY: Plan = {
  semesters: Array.from({ length: SEMESTERS }, () => ({ sgpa: '', credits: '' })),
  subjects: [{ name: '', credits: '4', grade: 'A' }, { name: '', credits: '4', grade: 'A' }, { name: '', credits: '3', grade: 'B+' }],
  target: '8.5',
};
const isPlan = (v: unknown): v is Plan => !!v && typeof v === 'object' && Array.isArray((v as Plan).semesters) && Array.isArray((v as Plan).subjects);
const n = (s: string) => (s.trim() === '' ? Number.NaN : Number(s));
const f2 = (x: number) => x.toFixed(2);

/**
 * CGPA predictor: exact CGPA from semester results (credit-weighted), SGPA
 * from expected grades, and where the student will finish by semester 8.
 * Saved with the account when signed in; pre-filled from saved results.
 */
export function CgpaPredictor({ fromRecords = [] }: { fromRecords?: Array<{ semester: number; sgpa: number; credits: number }> }) {
  const seeded = useMemo<Plan>(() => {
    if (!fromRecords.length) return EMPTY;
    const semesters = EMPTY.semesters.map((row, i) => {
      const hit = fromRecords.find(r => r.semester === i + 1);
      return hit ? { sgpa: String(hit.sgpa), credits: String(hit.credits) } : row;
    });
    return { ...EMPTY, semesters };
  }, [fromRecords]);
  const [plan, setPlan] = useLocalStorageState<Plan>(CGPA_PLANNER_KEY, seeded, isPlan);

  const semesters = plan.semesters.map((row, i) => ({ semester: i + 1, sgpa: n(row.sgpa), credits: n(row.credits) })).filter(r => Number.isFinite(r.sgpa) && Number.isFinite(r.credits) && r.credits > 0 && r.sgpa >= 0 && r.sgpa <= 10);
  const now = cgpaFrom(semesters);
  const expected = sgpaFromGrades(plan.subjects.map(s => ({ credits: n(s.credits), grade: s.grade })));
  const withExpected = expected ? [...semesters, { semester: (semesters.at(-1)?.semester ?? 0) + 1, sgpa: expected.sgpa, credits: expected.credits }] : semesters;
  const afterThis = expected ? cgpaFrom(withExpected) : null;
  const forecast = predictFinal({ semesters: withExpected, totalSemesters: SEMESTERS });
  const target = n(plan.target);
  const remainingCredits = forecast ? forecast.remainingSemesters * forecast.creditsPerSemester : 0;
  const base = afterThis ?? now;
  const needed = base && forecast && forecast.remainingSemesters > 0 ? requiredAverage({ cgpa: base.cgpa, credits: base.credits, target, remainingCredits }) : null;

  const trend = semesterTrend(semesters);
  const creditsNeeded = n(plan.creditsNeeded ?? '');

  const update = (next: Partial<Plan>) => setPlan(prev => ({ ...prev, ...next }));
  const setRow = (i: number, key: keyof Row, value: string) => update({ semesters: plan.semesters.map((r, j) => (j === i ? { ...r, [key]: value } : r)) });
  const setSubject = (i: number, next: Partial<Subject>) => update({ subjects: plan.subjects.map((s, j) => (j === i ? { ...s, ...next } : s)) });

  return (
    <div className="stack">
      <div className="grid grid-2">
        <section className="card stack cp-card" aria-labelledby="cp-results">
          <div className="card-head"><div><h3 id="cp-results">Your results so far</h3><p>SGPA and graded credits from each grade card.</p></div></div>
          <div className="table-wrap">
            <table className="table cp-table">
              <caption className="sr-only">Semester SGPA and credits</caption>
              <thead><tr><th scope="col">Sem</th><th scope="col">SGPA</th><th scope="col">Credits</th></tr></thead>
              <tbody>
                {plan.semesters.map((row, i) => (
                  <tr key={i}>
                    <th scope="row">{i + 1}</th>
                    <td><input className="input" inputMode="decimal" aria-label={`Semester ${i + 1} SGPA`} value={row.sgpa} onChange={e => setRow(i, 'sgpa', e.target.value)} placeholder="—" /></td>
                    <td><input className="input" inputMode="decimal" aria-label={`Semester ${i + 1} credits`} value={row.credits} onChange={e => setRow(i, 'credits', e.target.value)} placeholder="—" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cp-big" aria-live="polite">
            {now ? <><strong>{f2(now.cgpa)}</strong> <span className="small muted">CGPA over {now.credits} credits</span></> : <span className="small muted">Enter at least one semester to see your CGPA.</span>}
          </p>
        </section>

        <section className="card stack cp-card" aria-labelledby="cp-expected">
          <div className="card-head"><div><h3 id="cp-expected">This semester&apos;s expected grades</h3><p>Your best guess per subject. Credits from your registration.</p></div></div>
          <ul className="cp-subjects">
            {plan.subjects.map((s, i) => (
              <li key={i}>
                <input className="input" aria-label={`Subject ${i + 1} name`} value={s.name} onChange={e => setSubject(i, { name: e.target.value })} placeholder={`Subject ${i + 1}`} />
                <input className="input cp-credits" inputMode="decimal" aria-label={`Subject ${i + 1} credits`} value={s.credits} onChange={e => setSubject(i, { credits: e.target.value })} />
                <select className="input cp-grade" aria-label={`Subject ${i + 1} expected grade`} value={s.grade} onChange={e => setSubject(i, { grade: e.target.value as Grade })}>
                  {GRADES.map(g => <option key={g} value={g}>{g} ({GRADE_POINTS[g]})</option>)}
                </select>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove subject ${i + 1}`} onClick={() => update({ subjects: plan.subjects.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }} disabled={plan.subjects.length >= 14} onClick={() => update({ subjects: [...plan.subjects, { name: '', credits: '3', grade: 'A' }] })}><Plus size={14} aria-hidden="true" /> Add subject</button>
          <p className="cp-big" aria-live="polite">
            {expected ? <><strong>{f2(expected.sgpa)}</strong> <span className="small muted">predicted SGPA ({expected.credits} credits){afterThis ? <>; CGPA becomes <strong>{f2(afterThis.cgpa)}</strong></> : null}</span></> : <span className="small muted">Add subjects with credits to predict this semester.</span>}
          </p>
        </section>
      </div>

      {trend && (
        <section className="card stack" aria-labelledby="cp-trend">
          <div className="card-head"><div><h3 id="cp-trend">How your semesters went</h3><p>Each semester&apos;s SGPA against your CGPA so far.</p></div></div>
          {trend.running.length > 1 && (
            <LineChart label="SGPA by semester" data={trend.running.map(r => ({ label: `Sem ${r.semester}`, value: r.sgpa }))} min={Math.max(0, Math.floor(Math.min(...trend.running.map(r => r.sgpa)) - 1))} max={10} target={trend.latest.cgpa} targetLabel={`CGPA ${f2(trend.latest.cgpa)}`} height={200} />
          )}
          <div className="cp-forecast">
            <div><span className="small muted">Best semester</span><strong>Sem {trend.best.semester}: {f2(trend.best.sgpa)}</strong></div>
            <div><span className="small muted">Weakest semester</span><strong>Sem {trend.weakest.semester}: {f2(trend.weakest.sgpa)}</strong></div>
            <div><span className="small muted">Latest vs your earlier average</span><strong>{trend.change === null ? '—' : `${trend.change > 0 ? '+' : ''}${f2(trend.change)}`}</strong></div>
          </div>
          <div className="row" style={{ gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
            <label className="field" style={{ maxWidth: 200 }}><span className="field-label">Credits needed to graduate</span><input className="input" inputMode="numeric" value={plan.creditsNeeded ?? ''} onChange={e => update({ creditsNeeded: e.target.value })} placeholder="From your scheme" /></label>
            <p className="small" style={{ margin: 0, flex: '1 1 260px' }} aria-live="polite">
              {Number.isFinite(creditsNeeded) && creditsNeeded > 0
                ? <><strong>{trend.credits}</strong> of {creditsNeeded} credits done{creditsNeeded > trend.credits ? <>; <strong>{Math.round((creditsNeeded - trend.credits) * 10) / 10}</strong> to go.</> : '. You have the credits you need.'}</>
                : <><strong>{trend.credits}</strong> graded credits so far. Add the total from your programme scheme to track what&apos;s left.</>}
            </p>
          </div>
          {Number.isFinite(creditsNeeded) && creditsNeeded > 0 && (
            <div className="meter" role="img" aria-label={`${Math.round(Math.min(100, (trend.credits / creditsNeeded) * 100))} percent of credits done`}><span className="meter-fill" style={{ width: `${Math.min(100, (trend.credits / creditsNeeded) * 100)}%` }} /></div>
          )}
        </section>
      )}

      <section className="card stack" aria-labelledby="cp-finish">
        <div className="card-head"><div><h3 id="cp-finish"><TrendingUp size={18} aria-hidden="true" /> Where you&apos;ll finish</h3><p>Projected CGPA after semester {SEMESTERS}, from your results{expected ? ' and this semester\u2019s expected grades' : ''}.</p></div></div>
        {!forecast ? (
          <p className="small muted">Enter your semester results above to see a prediction.</p>
        ) : forecast.remainingSemesters === 0 ? (
          <p>Final CGPA: <strong>{f2(forecast.current)}</strong></p>
        ) : (
          <>
            <div className="cp-forecast">
              <div><span className="small muted">If you keep your recent pace ({f2(forecast.steadySgpa)})</span><strong>{f2(forecast.steady)}</strong></div>
              <div><span className="small muted">If your trend continues</span><strong>{f2(forecast.trend)}</strong></div>
              <div><span className="small muted">Range: worst to best</span><strong>{f2(forecast.worst)}–{f2(forecast.best)}</strong></div>
            </div>
            <div className="row" style={{ gap: 10, alignItems: 'end' }}>
              <label className="field" style={{ maxWidth: 160 }}><span className="field-label">Target CGPA</span><input className="input" inputMode="decimal" value={plan.target} onChange={e => update({ target: e.target.value })} /></label>
              <p className="small" style={{ margin: 0, flex: '1 1 260px' }} aria-live="polite">
                <Sparkles size={14} aria-hidden="true" />{' '}
                {!needed ? 'Enter a target from 0 to 10.'
                  : needed.alreadyMet ? 'You will stay above this target whatever happens.'
                  : needed.achievable ? <>Average <strong>{f2(needed.required)}</strong> SGPA over your last {forecast.remainingSemesters} {forecast.remainingSemesters === 1 ? 'semester' : 'semesters'} (about {Math.round(remainingCredits)} credits) to finish at {plan.target}.</>
                  : <>Out of reach: it would need {f2(needed.required)} SGPA, above the 10-point maximum. The best possible finish is {f2(forecast.best)}.</>}
              </p>
            </div>
          </>
        )}
        <p className="tiny muted" style={{ margin: 0 }}>
          Credit-weighted, as on JIIT grade cards (A+ 10, A 9, B+ 8, B 7, C+ 6, C 5, D 4, F 0). Remaining semesters are assumed to carry {forecast ? Math.round(forecast.creditsPerSemester) : 'your average'} credits each. Your official grade card is final.
        </p>
      </section>
    </div>
  );
}
