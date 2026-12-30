'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useSingleAction } from '@/components/use-single-action';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { BRANCHES } from '@/lib/study/branches.mjs';
import { CAMPUSES, CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';

type Answers = { name: string; campus: string; branch: string; semester: string; batch: string };

const QUESTIONS: { key: Exclude<keyof Answers, 'batch' | 'name'>; label: string; options: { value: string; label: string; full?: string }[] }[] = [
  { key: 'campus', label: 'Campus', options: CAMPUSES.map(item => ({ value: item.code, label: item.name })) },
  { key: 'branch', label: 'Branch', options: BRANCHES.map(item => ({ value: item.code, label: item.short, full: item.name })) },
  { key: 'semester', label: 'Semester', options: Array.from({ length: 10 }, (_, index) => ({ value: String(index + 1), label: String(index + 1), full: `Semester ${index + 1}` })) },
];

/**
 * What the site needs to open on a student's own subjects. Asked
 * once, first thing after signing in, with one tap for each. The batch finds the timetable classmates share.
 */
export function QuickSetup({ initial }: { initial: Answers }) {
  const router = useRouter();
  const toast = useToast();
  const [answers, setAnswers] = useState(initial);
  const { busy, run } = useSingleAction();
  const [batchError, setBatchError] = useState('');
  const [error, setError] = useState('');
  const [hidden, setHidden] = useLocalStorageState('jiit-toppers:quick-setup-hidden:v1', false);
  const [, rememberCampus] = useLocalStorageState<string>(CAMPUS_STORAGE_KEY, '62');
  if (hidden) return null;

  const missing = QUESTIONS.filter(question => !answers[question.key]).map(question => question.label.toLowerCase());
  const save = async () => {
    setBatchError('');
    if (missing.length) { setError(`Choose your ${new Intl.ListFormat('en-IN').format(missing)}.`); return; }
    setError('');
    const result = await request('/api/me', {
      method: 'PATCH',
      body: { ...(!initial.name && answers.name.trim() && { name: answers.name.trim() }), campusCode: answers.campus, branchCode: answers.branch, currentSemester: Number(answers.semester), ...(answers.batch.trim() && { batch: answers.batch.trim() }) },
    });
    if (!result.ok) {
      const batch = fieldErrorsFor(result).batch;
      if (batch) setBatchError(batch); else setError(messageFor(result));
      return;
    }
    rememberCampus(answers.campus);
    toast.success('All set', 'Your subjects and files are ready.');
    router.refresh();
  };

  return (
    <form className="card stack quick-setup" aria-labelledby="quick-setup-title" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(save); }} noValidate>
      <div>
        <h2 id="quick-setup-title" className="h4">Set up your semester</h2>
        <p className="small muted">Three taps, and the site opens on your own subjects.</p>
      </div>
      {QUESTIONS.map(({ key, label, options }) => (
        <fieldset key={key} className="setup-question">
          <legend className="field-label">{label}</legend>
          <div className="chip-group">
            {options.map(option => (
              <label key={option.value} className={`chip${answers[key] === option.value ? ' is-active' : ''}`} title={option.full}>
                <input type="radio" className="sr-only" name={`setup-${key}`} value={option.value} aria-label={option.full} checked={answers[key] === option.value} onChange={() => { setError(''); setAnswers(current => ({ ...current, [key]: option.value })); }} />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {!initial.name && (
        <label className="field setup-batch">
          <span>Your name <span className="opt">(optional)</span></span>
          <input className="input" maxLength={80} autoComplete="name" value={answers.name} onChange={event => { setError(''); setAnswers(current => ({ ...current, name: event.target.value })); }} />
        </label>
      )}
      <label className="field setup-batch">
        <span>Class batch <span className="opt">(optional, like B7)</span></span>
        <input className="input" maxLength={8} autoCapitalize="characters" autoComplete="off" value={answers.batch} aria-invalid={Boolean(batchError) || undefined} onChange={event => { setBatchError(''); setAnswers(current => ({ ...current, batch: event.target.value })); }} />
        {batchError && <span className="field-error" role="alert">{batchError}</span>}
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="row" style={{ gap: 8 }}>
        <Button variant="brand" type="submit" loading={busy}>Show my subjects</Button>
        <Button variant="ghost" onClick={() => setHidden(true)}>Not now</Button>
      </div>
    </form>
  );
}
