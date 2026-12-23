'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { CheckCircle2, Circle, ListChecks, X } from 'lucide-react';

const HIDE_KEY = 'jiit-toppers:setup-hidden:v1';
const WATCH = [
  'jiit-toppers:portal-sync-at:v1',
  'jiit-toppers:timetable:v1',
  'jiit-toppers:exam-events:v1',
  'jiit-toppers:reminders:v1',
  'jiit-toppers:rooms-share:v1',
  HIDE_KEY,
] as const;

const subscribe = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener('jiit-local-storage-change', callback);
  return () => { window.removeEventListener('storage', callback); window.removeEventListener('jiit-local-storage-change', callback); };
};
const read = (key: string) => { try { return window.localStorage.getItem(key) ?? ''; } catch { return ''; } };
// One string, so React only re-renders when one of these keys changes.
const snapshot = () => WATCH.map(read).join('\u0000');
const hasItems = (raw: string) => { try { const v = JSON.parse(raw); return Array.isArray(v) && v.length > 0; } catch { return false; } };

/**
 * "Get set up": the few things that make the rest of the site work by
 * itself, each ticked off automatically as it happens. Disappears once
 * everything is done, or when hidden.
 */
export function SetupChecklist({ signedIn }: { signedIn: boolean }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  if (raw === null) return null;
  const [synced, timetable, exams, reminders, share, hidden] = raw.split('\u0000');
  if (hidden === '1') return null;

  const steps = [
    { done: signedIn, label: 'Sign in with your college Google account', why: 'keeps your data in sync across devices', href: '/sign-in?next=/dashboard' },
    { done: Boolean(synced), label: 'Connect My JIIT', why: 'attendance, your datesheet and results fill in by themselves', href: '/portal' },
    { done: hasItems(timetable), label: 'Add your timetable', why: 'next class, free rooms, leave planning and reminders', href: '/timetable?tab=edit' },
    { done: hasItems(exams), label: 'Get your exams in', why: 'countdowns, a revision plan and Quiz me for the next one', href: '/exams' },
    { done: reminders === 'on', label: 'Turn on reminders', why: 'a nudge before classes and exams, and your week on Sunday', href: '/dashboard#brief-title' },
    ...(signedIn ? [{ done: Boolean(share), label: 'Share your rooms', why: 'helps everyone find an empty classroom', href: '/rooms' }] : []),
  ];
  const done = steps.filter(s => s.done).length;
  if (done === steps.length) return null;
  const hide = () => {
    window.localStorage.setItem(HIDE_KEY, '1');
    window.dispatchEvent(new CustomEvent('jiit-local-storage-change', { detail: HIDE_KEY }));
  };

  return (
    <section className="card stack stack-sm setup" aria-labelledby="setup-title">
      <div className="row-between" style={{ gap: 8 }}>
        <h2 id="setup-title" className="h5 row" style={{ gap: 8, margin: 0 }}><ListChecks size={18} aria-hidden="true" /> Get set up</h2>
        <div className="row" style={{ gap: 8 }}>
          <span className="badge">{done} of {steps.length} done</span>
          <button type="button" className="icon-btn" onClick={hide} aria-label="Hide Get set up"><X size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="setup-bar" role="progressbar" aria-label="Set-up progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
        <span style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="setup-list">
        {steps.map(step => (
          <li key={step.label} className={step.done ? 'is-done' : ''}>
            {step.done ? <CheckCircle2 size={17} aria-hidden="true" className="text-success" /> : <Circle size={17} aria-hidden="true" />}
            <span>
              {step.done ? <span className="strong">{step.label}</span> : <Link href={step.href} className="strong">{step.label}</Link>}
              <span className="small muted">: {step.why}</span>
              <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
