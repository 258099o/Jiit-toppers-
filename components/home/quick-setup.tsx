'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';
import { BRANCHES } from '@/lib/study/branches.mjs';

/**
 * The two answers that tailor the whole site: branch and semester. Saved to
 * the student's profile; everything else can be filled in later.
 */
export function QuickSetup() {
  const router = useRouter();
  const toast = useToast();
  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branch || !semester) { setError('Choose both your branch and your semester.'); return; }
    setBusy(true);
    setError('');
    const result = await request('/api/me', { method: 'PATCH', body: { branchCode: branch, currentSemester: Number(semester) } });
    setBusy(false);
    if (!result.ok) { setError(messageFor(result)); return; }
    toast.success('All set', 'Notes, subjects and Topper now start from your semester.');
    router.refresh();
  }

  return (
    <form className="quick-setup" onSubmit={submit} aria-label="Set up your branch and semester">
      <span className="small">Tell us two things to see your own subjects and notes first:</span>
      <select className="input input-sm" value={branch} onChange={e => setBranch(e.target.value)} aria-label="Branch">
        <option value="">Branch</option>
        {BRANCHES.map(b => <option key={b.code} value={b.code}>{b.short}</option>)}
      </select>
      <select className="input input-sm" value={semester} onChange={e => setSemester(e.target.value)} aria-label="Semester">
        <option value="">Semester</option>
        {Array.from({ length: 8 }, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}
      </select>
      <button type="submit" className="btn btn-brand btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      {error && <span className="small text-danger" role="alert">{error}</span>}
    </form>
  );
}
