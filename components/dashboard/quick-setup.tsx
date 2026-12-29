'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { BRANCHES } from '@/lib/study/branches.mjs';
import { CAMPUSES, CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';

type Answers = { campus: string; branch: string; semester: string; year: string };

/**
 * The four things the site needs to open on a student's own subjects, asked
 * once on their dashboard instead of on a separate profile page.
 */
export function QuickSetup({ initial }: { initial: Answers }) {
  const router = useRouter();
  const toast = useToast();
  const [answers, setAnswers] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useLocalStorageState('jiit-toppers:quick-setup-hidden:v1', false);
  const [, rememberCampus] = useLocalStorageState<string>(CAMPUS_STORAGE_KEY, '62');
  if (hidden) return null;

  const set = (key: keyof Answers) => (event: { target: { value: string } }) => setAnswers(current => ({ ...current, [key]: event.target.value }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const result = await request('/api/me', {
      method: 'PATCH',
      body: {
        campusCode: answers.campus,
        branchCode: answers.branch,
        currentSemester: Number(answers.semester),
        ...(answers.year && { admissionYear: Number(answers.year) }),
      },
    });
    setSaving(false);
    if (!result.ok) { setError(messageFor(result)); return; }
    rememberCampus(answers.campus);
    toast.success('All set', 'Your subjects and files are ready.');
    router.refresh();
  };

  const thisYear = new Date().getFullYear();
  return (
    <form className="card stack" aria-labelledby="quick-setup-title" onSubmit={save}>
      <div>
        <h2 id="quick-setup-title" className="h4">Set up your semester</h2>
        <p className="small muted">Your subjects, papers, rooms and exams then open on what is yours.</p>
      </div>
      <div className="form-grid two">
        <label className="field"><span>Campus</span>
          <select className="input" required value={answers.campus} onChange={set('campus')}>
            <option value="" disabled>Choose</option>
            {CAMPUSES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <label className="field"><span>Branch</span>
          <select className="input" required value={answers.branch} onChange={set('branch')}>
            <option value="" disabled>Choose</option>
            {BRANCHES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <label className="field"><span>Semester</span>
          <select className="input" required value={answers.semester} onChange={set('semester')}>
            <option value="" disabled>Choose</option>
            {Array.from({ length: 10 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Semester {value}</option>)}
          </select>
        </label>
        <label className="field"><span>Year you joined <span className="opt">(optional)</span></span>
          <select className="input" value={answers.year} onChange={set('year')}>
            <option value="">Skip</option>
            {Array.from({ length: 8 }, (_, index) => thisYear - index).map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="row" style={{ gap: 8 }}>
        <Button variant="brand" type="submit" loading={saving}>Save</Button>
        <Button variant="ghost" onClick={() => setHidden(true)}>Not now</Button>
      </div>
    </form>
  );
}
