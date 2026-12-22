'use client';

import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { calculateAttendance, calculateSkippableClasses } from '@/lib/academic-calculations.mjs';

function toCount(value: string) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : NaN;
}

/**
 * A working attendance check in the hero, not a mock-up. All maths runs in the
 * browser; nothing is stored or sent anywhere.
 */
export function HeroAttendance() {
  const id = useId();
  const [held, setHeld] = useState('40');
  const [attended, setAttended] = useState('31');
  const target = 75;

  const h = toCount(held);
  const a = toCount(attended);
  const result = calculateAttendance({ held: h, attended: a, target });
  const skippable = calculateSkippableClasses({ held: h, attended: a, target });
  const pct = result.valid && result.percentage !== null ? result.percentage : null;
  const tone = pct === null ? 'muted' : pct >= target ? 'success' : 'danger';

  return (
    <div className="card hero-tool" aria-labelledby={`${id}-title`}>
      <div className="row-between">
        <h2 id={`${id}-title`} className="h5">Attendance check</h2>
        <span className="badge">Target {target}%</span>
      </div>
      <div className="form-grid two">
        <label className="field">
          <span>Classes held</span>
          <input className="input" inputMode="numeric" value={held} onChange={e => setHeld(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
        </label>
        <label className="field">
          <span>Classes attended</span>
          <input className="input" inputMode="numeric" value={attended} onChange={e => setAttended(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
        </label>
      </div>
      <div className="hero-tool-result" aria-live="polite">
        <div className="progress" role="img" aria-label={pct === null ? 'No attendance yet' : `Attendance ${pct.toFixed(1)} percent`}>
          <motion.span
            className={`progress-fill ${tone === 'danger' ? 'is-danger' : 'is-success'}`}
            initial={false}
            animate={{ width: `${Math.min(100, pct ?? 0)}%` }}
            transition={{ type: 'spring', stiffness: 140, damping: 22 }}
          />
          <i className="progress-marker" style={{ left: `${target}%` }} aria-hidden="true" />
        </div>
        {!result.valid ? (
          <p className="muted small">Attended classes cannot exceed classes held.</p>
        ) : pct === null ? (
          <p className="muted small">Enter the classes held so far.</p>
        ) : (
          <p className="small">
            <strong className={`text-${tone}`}>{pct.toFixed(1)}%</strong>{' '}
            {pct >= target
              ? <>— you can miss <strong>{skippable ?? 0}</strong> more {skippable === 1 ? 'class' : 'classes'} and stay at {target}%.</>
              : <>— attend the next <strong>{result.classesNeeded}</strong> {result.classesNeeded === 1 ? 'class' : 'classes'} in a row to reach {target}%.</>}
          </p>
        )}
      </div>
      <p className="tiny muted">Runs in your browser. Estimates only; follow JIIT&apos;s published attendance rules.</p>
    </div>
  );
}
