'use client';

import { useId, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Target } from 'lucide-react';
import { calculateRequiredSgpa } from '@/lib/academic-calculations.mjs';

const num = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

/** Required-SGPA planner. Pre-filled from the student's own records when available. */
export function ForecastPanel({ initialCgpa, initialCredits }: { initialCgpa: number | null; initialCredits: number }) {
  const id = useId();
  const [cgpa, setCgpa] = useState(initialCgpa !== null ? String(initialCgpa) : '');
  const [credits, setCredits] = useState(initialCredits > 0 ? String(initialCredits) : '');
  const [target, setTarget] = useState(initialCgpa !== null ? String(Math.min(10, Math.round((initialCgpa + 0.3) * 10) / 10)) : '8.5');
  const [upcoming, setUpcoming] = useState('24');

  const result = useMemo(
    () => calculateRequiredSgpa({ currentCgpa: num(cgpa), completedCredits: num(credits), targetCgpa: num(target), upcomingCredits: num(upcoming) }),
    [cgpa, credits, target, upcoming],
  );

  const scenarios = useMemo(() => {
    const current = num(cgpa);
    const done = num(credits);
    const next = num(upcoming);
    if (![current, done, next].every(Number.isFinite) || next <= 0 || done < 0) return [];
    return [7, 8, 9, 10].map(sgpa => ({ sgpa, cgpa: Math.round(((current * done + sgpa * next) / (done + next)) * 100) / 100 }));
  }, [cgpa, credits, upcoming]);

  const fill = result ? Math.max(0, Math.min(100, (result.required / 10) * 100)) : 0;

  return (
    <div className="grid grid-2">
      <div className="card stack">
        <div className="card-head"><div><h3>Target CGPA planner</h3><p>Find the SGPA you need next semester.</p></div></div>
        <div className="form-grid two">
          <label className="field"><span>Current CGPA</span><input className="input" inputMode="decimal" value={cgpa} onChange={e => setCgpa(e.target.value)} placeholder="e.g. 8.1" /></label>
          <label className="field"><span>Credits completed</span><input className="input" inputMode="decimal" value={credits} onChange={e => setCredits(e.target.value)} placeholder="e.g. 96" /></label>
          <label className="field"><span>Target CGPA</span><input className="input" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} /></label>
          <label className="field"><span>Credits this semester</span><input className="input" inputMode="decimal" value={upcoming} onChange={e => setUpcoming(e.target.value)} /></label>
        </div>
        <p className="tiny muted">Graded credits only. Pre-filled from your saved records where possible; edit freely, as nothing here is saved.</p>
      </div>
      <div className="card stack" aria-live="polite" aria-labelledby={`${id}-result`}>
        <div className="row"><span className="icon-tile"><Target size={20} aria-hidden="true" /></span><h3 id={`${id}-result`}>Required SGPA</h3></div>
        {!result ? (
          <p className="muted">Enter CGPA values from 0 to 10, completed credits of 0 or more, and this semester&apos;s credits.</p>
        ) : (
          <>
            <div className="row" style={{ alignItems: 'baseline' }}>
              <span className={`stat-value ${result.alreadyMet ? 'text-success' : result.achievable ? '' : 'text-danger'}`} style={{ fontSize: '2.6rem' }}>
                {result.alreadyMet ? '—' : result.required.toFixed(2)}
              </span>
              <span className="muted small">{result.alreadyMet ? 'Target already secured' : result.achievable ? 'needed this semester' : 'above the 10-point maximum'}</span>
            </div>
            <div className="progress" role="img" aria-label={`Required SGPA ${result.required.toFixed(2)} out of 10`}>
              <motion.span className={`progress-fill ${result.achievable ? (result.required > 9 ? 'is-warning' : 'is-success') : 'is-danger'}`} initial={false} animate={{ width: `${fill}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
            </div>
            <p className="small">
              {result.alreadyMet
                ? 'Even a 0 SGPA this semester would keep you at or above the target. Aim higher!'
                : result.achievable
                  ? `Score ${result.required.toFixed(2)} or more across ${upcoming} credits to reach ${target}.`
                  : 'This target cannot be reached in one semester. Try spreading it over two semesters or adjusting the target.'}
            </p>
          </>
        )}
        {scenarios.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">CGPA after this semester for different SGPA results</caption>
              <thead><tr><th scope="col">If you score</th>{scenarios.map(s => <th key={s.sgpa} scope="col">{s.sgpa.toFixed(1)}</th>)}</tr></thead>
              <tbody><tr><th scope="row">CGPA becomes</th>{scenarios.map(s => <td key={s.sgpa}>{s.cgpa.toFixed(2)}</td>)}</tr></tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
