'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useSingleAction } from '@/components/use-single-action';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';

const OUTCOMES = [
  ['', 'Prefer not to say'], ['SELECTED', 'Selected'], ['NOT_SELECTED', 'Not selected'],
  ['IN_PROCESS', 'Still in process'], ['DID_NOT_PROCEED', 'Did not proceed'],
] as const;

const FIELDS = ['company', 'role', 'year', 'title', 'content'];

/** Submit an interview experience. It is held for moderator review before anyone sees it. */
export function ExperienceForm() {
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [outcome, setOutcome] = useState('');
  const [content, setContent] = useState('');
  const { busy, run } = useSingleAction();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError('');
    setFieldErrors({});
    const parsedYear = Number(year);
    const result = await request('/api/careers/experiences', {
      method: 'POST',
      body: { company, title, role: role || null, year: Number.isInteger(parsedYear) && year ? parsedYear : null, outcome: outcome || null, content },
    });
    if (!result.ok) {
      const fields = fieldErrorsFor(result);
      setFieldErrors(fields);
      // Beside its field when there is one, below the form when there is not.
      setError(FIELDS.some(field => fields[field]) ? '' : messageFor(result));
      return;
    }
    setDone(true);
    setCompany(''); setTitle(''); setRole(''); setOutcome(''); setContent('');
  };

  const problem = (field: string) => fieldErrors[field] && <span className="field-error" role="alert">{fieldErrors[field]}</span>;

  if (done) {
    return (
      <div className="card stack" role="status">
        <div className="row"><CheckCircle2 className="text-success" size={20} aria-hidden="true" /><h3>Thanks, it&apos;s with the moderators</h3></div>
        <p className="small muted">Experiences appear here after a moderator checks them for personal details and accuracy. You&apos;ll get a notification when it&apos;s reviewed.</p>
        <Button variant="secondary" onClick={() => setDone(false)} style={{ justifySelf: 'start' }}>Share another</Button>
      </div>
    );
  }

  return (
    <form className="card stack" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(submit); }} noValidate>
      <div className="card-head"><div><h3>Share your interview experience</h3><p>Help juniors prepare. Don&apos;t include anyone&apos;s personal details or confidential test questions.</p></div></div>
      <div className="form-grid two">
        <label className="field"><span>Company</span><input className="input" required minLength={2} maxLength={100} value={company} aria-invalid={Boolean(fieldErrors.company) || undefined} onChange={e => setCompany(e.target.value)} />{problem('company')}</label>
        <label className="field"><span>Role</span><input className="input" maxLength={120} value={role} aria-invalid={Boolean(fieldErrors.role) || undefined} onChange={e => setRole(e.target.value)} placeholder="SDE intern" />{problem('role')}</label>
        <label className="field"><span>Year</span><input className="input" inputMode="numeric" value={year} aria-invalid={Boolean(fieldErrors.year) || undefined} onChange={e => setYear(e.target.value)} />{problem('year')}</label>
        <label className="field"><span>Outcome</span><select className="input" value={outcome} onChange={e => setOutcome(e.target.value)}>{OUTCOMES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <label className="field"><span>Headline</span><input className="input" required minLength={5} maxLength={160} value={title} aria-invalid={Boolean(fieldErrors.title) || undefined} onChange={e => setTitle(e.target.value)} placeholder="Three rounds: OA, DSA, HR" />{problem('title')}</label>
      <label className="field">
        <span>Your experience</span>
        <textarea className="input" required rows={8} minLength={80} maxLength={12000} value={content} aria-invalid={Boolean(fieldErrors.content) || undefined} onChange={e => setContent(e.target.value)} placeholder="Rounds, topics asked, how you prepared, what you'd do differently…" />
        {problem('content')}
        <span className="field-help">{content.trim().length < 80 ? `${80 - content.trim().length} more characters needed` : `${content.length.toLocaleString()} / 12,000`}</span>
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <Button variant="brand" type="submit" loading={busy} disabled={company.trim().length < 2 || title.trim().length < 5 || content.trim().length < 80} style={{ justifySelf: 'start' }}>Submit for review</Button>
    </form>
  );
}
