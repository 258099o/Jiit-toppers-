'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useSingleAction } from '@/components/use-single-action';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';
import { saveJiitRecord, useJiitRecord } from '@/lib/client/jiit-record';
import { cleanEnrolment } from '@/lib/profile/enrolment.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { BRANCHES } from '@/lib/study/branches.mjs';
import { CAMPUSES, CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';

type Profile = { name: string | null; bio: string | null; admissionYear: number | null; currentSemester: number | null; branchCode: string | null; campusCode: string | null; batch: string | null };

/** Fields that show their own problem beside them. */
const SHOWN = ['name', 'batch', 'bio', 'admissionYear', 'currentSemester', 'branchCode', 'campusCode'];

/** Edits the fields other students can see (name, bio, batch) and the branch and semester used to tailor the site. */
export function ProfileForm({ initial, suggestedEnrolment }: { initial: Profile; /** Read from a college address, offered but never saved by itself. */ suggestedEnrolment: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(initial.name ?? '');
  const [bio, setBio] = useState(initial.bio ?? '');
  const [year, setYear] = useState(initial.admissionYear ? String(initial.admissionYear) : '');
  const [semester, setSemester] = useState(initial.currentSemester ? String(initial.currentSemester) : '');
  const [branch, setBranch] = useState(initial.branchCode ?? '');
  const [campus, setCampus] = useState(initial.campusCode ?? '');
  const [batch, setBatch] = useState(initial.batch ?? '');
  // Rooms and Today open on this campus.
  const [, rememberCampus] = useLocalStorageState<string>(CAMPUS_STORAGE_KEY, '62');
  // Kept with the student's own JIIT data, which follows their account; no one else can read it.
  const savedEnrolment = useJiitRecord()?.enrollmentNo ?? '';
  const [typedEnrolment, setEnrolment] = useState<string | null>(null);
  const enrolment = typedEnrolment ?? savedEnrolment;
  const { busy, run } = useSingleAction();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function save() {
    setError('');
    setFieldErrors({});
    const number = cleanEnrolment(enrolment);
    if (number === null) { setFieldErrors({ enrolment: 'Use letters and numbers only, like 23103001.' }); return; }
    const result = await request('/api/me', {
      method: 'PATCH',
      body: {
        name: name.trim() || null,
        bio: bio.trim() || null,
        admissionYear: year ? Number(year) : null,
        currentSemester: semester ? Number(semester) : null,
        branchCode: branch || null,
        campusCode: campus || null,
        batch: batch.trim() || null,
      },
    });
    if (!result.ok) {
      const fields = fieldErrorsFor(result);
      setFieldErrors(fields);
      // A problem shown next to its field is not repeated above the button.
      setError(SHOWN.some(field => fields[field]) ? '' : messageFor(result));
      return;
    }
    if (campus) rememberCampus(campus);
    if (number !== savedEnrolment) saveJiitRecord({ enrollmentNo: number });
    setEnrolment(null);
    toast.success('Profile saved');
    router.refresh();
  }

  const problem = (field: string) => fieldErrors[field] && <span className="field-error" role="alert">{fieldErrors[field]}</span>;
  const thisYear = new Date().getFullYear();
  return (
    <form className="stack" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(save); }} noValidate>
      <div className="form-grid two">
        <label className="field"><span>Display name</span><input className="input" maxLength={80} value={name} aria-invalid={Boolean(fieldErrors.name) || undefined} onChange={e => setName(e.target.value)} placeholder="How other students see you" />{fieldErrors.name && <span className="field-error" role="alert">{fieldErrors.name}</span>}</label>
        <label className="field">
          <span>Year you joined</span>
          <select className="input" value={year} aria-invalid={Boolean(fieldErrors.admissionYear) || undefined} onChange={e => setYear(e.target.value)}>
            <option value="">Prefer not to say</option>
            {Array.from({ length: 12 }, (_, index) => thisYear - index).map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          {problem('admissionYear')}
        </label>
        <label className="field">
          <span>Current semester</span>
          <select className="input" value={semester} aria-invalid={Boolean(fieldErrors.currentSemester) || undefined} onChange={e => setSemester(e.target.value)}>
            <option value="">Not set</option>
            {Array.from({ length: 10 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Semester {value}</option>)}
          </select>
          {problem('currentSemester')}
          <span className="field-help">Study Vault and Exams open on this semester.</span>
        </label>
        <label className="field">
          <span>Branch</span>
          <select className="input" value={branch} aria-invalid={Boolean(fieldErrors.branchCode) || undefined} onChange={e => setBranch(e.target.value)}>
            <option value="">Not set</option>
            {BRANCHES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
          {problem('branchCode')}
          <span className="field-help">Shows your branch&apos;s subjects first.</span>
        </label>
        <label className="field">
          <span>Campus</span>
          <select className="input" value={campus} aria-invalid={Boolean(fieldErrors.campusCode) || undefined} onChange={e => setCampus(e.target.value)}>
            <option value="">Not set</option>
            {CAMPUSES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
          {problem('campusCode')}
          <span className="field-help">Free rooms and the mess menu open on this campus.</span>
        </label>
        <label className="field">
          <span>Class batch</span>
          <input className="input" maxLength={8} autoCapitalize="characters" autoComplete="off" value={batch} aria-invalid={Boolean(fieldErrors.batch) || undefined} onChange={e => setBatch(e.target.value)} placeholder="B7" />
          {fieldErrors.batch ? <span className="field-error" role="alert">{fieldErrors.batch}</span> : <span className="field-help">The one on your timetable. It finds the timetable your classmates share.</span>}
        </label>
        <label className="field">
          <span>Enrolment number <span className="opt">(optional)</span></span>
          <input className="input" maxLength={20} autoCapitalize="characters" autoComplete="off" value={enrolment} aria-invalid={Boolean(fieldErrors.enrolment) || undefined} onChange={e => setEnrolment(e.target.value)} />
          {problem('enrolment') || (suggestedEnrolment && !enrolment
            ? <span className="field-help">Your college email says {suggestedEnrolment}. <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEnrolment(suggestedEnrolment)}>Use it</button></span>
            : <span className="field-help">Only you can see this. It is not checked with JIIT.</span>)}
        </label>
      </div>
      <label className="field">
        <span>Short bio <span className="opt">(public, optional)</span></span>
        <textarea className="input" rows={3} maxLength={280} value={bio} onChange={e => setBio(e.target.value)} placeholder="CSE '27 · into backend and competitive programming" />
        {problem('bio')}
        <span className="field-help">{bio.length}/280 · don&apos;t include phone numbers or addresses</span>
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <Button variant="brand" type="submit" loading={busy} style={{ justifySelf: 'start' }}>Save profile</Button>
    </form>
  );
}
