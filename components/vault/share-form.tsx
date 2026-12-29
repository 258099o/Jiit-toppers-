'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request, type ApiResult } from '@/lib/client/request';
import { RESOURCE_CATEGORIES, fileProblem, shareFormErrors, shareMessage } from '@/lib/resources/share-form.mjs';

/** The subjects suggested while sharing; the server passes these so the full link list stays out of the browser bundle. */
export type SubjectOption = { code: string; name: string; semester: number };
type LinkRow = { key: number; title: string; url: string };

const say = (result: Extract<ApiResult<unknown>, { ok: false }>) => result.message ?? shareMessage(result.error) ?? messageFor(result);

/** Share study material: Google Drive links, or files for a moderator to check. */
export function ShareForm({ subjects, initialSubject = '', initialCategory = 'NOTE', initialSemester = 1 }: { initialSubject?: string; subjects: SubjectOption[]; initialCategory?: string; initialSemester?: number }) {
  const toast = useToast();
  const [semester, setSemester] = useState(String(initialSemester));
  const [subject, setSubject] = useState(initialSubject);
  const [category, setCategory] = useState(initialCategory);
  const [links, setLinks] = useState<LinkRow[]>([{ key: 0, title: '', url: '' }]);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  // State arrives with the next render; this stops a second press that comes before it.
  const sending = useRef(false);
  const submissionKey = useRef<string | null>(null);
  const nextKey = useRef(1);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const form = useRef<HTMLFormElement | null>(null);

  /** Every edit makes this a different submission, and clears what was said about that field. */
  const edited = (...fields: string[]) => {
    submissionKey.current = null;
    setDone('');
    setError('');
    setErrors(current => Object.fromEntries(Object.entries(current).filter(([field]) => !fields.includes(field))));
  };
  const setLink = (index: number, field: 'title' | 'url', value: string) => { edited(`${field}-${index}`); setLinks(rows => rows.map((row, at) => (at === index ? { ...row, [field]: value } : row))); };
  const removeLink = (index: number) => { edited(...links.flatMap((_, at) => [`title-${at}`, `url-${at}`])); setLinks(rows => rows.filter((_, at) => at !== index)); };

  async function uploadFiles() {
    const total = files.length;
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${total}`);
      const started = await request<{ id: string; url: string; mime: string }>('/api/resources/upload', { method: 'POST', body: { semester: Number(semester), subjectName: subject.trim(), category, name: file.name, size: file.size } });
      if (!started.ok) return say(started);
      const { id, url, mime } = started.data;
      const sent = await fetch(url, { method: 'PUT', headers: { 'Content-Type': mime }, body: file }).then(response => response.ok, () => false);
      const checked = sent ? await request(`/api/resources/upload/${encodeURIComponent(id)}`, { method: 'POST', timeoutMs: 60_000 }) : null;
      if (!checked?.ok) {
        // Leaves no half-uploaded entry behind.
        await request(`/api/resources/${encodeURIComponent(id)}`, { method: 'DELETE' });
        return checked ? say(checked) : `${file.name} could not be uploaded. Check your connection and try again.`;
      }
      setFiles(current => current.filter(item => item !== file));
    }
    return null;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    const found = shareFormErrors({ subject, links, files });
    setErrors(found);
    setError('');
    setDone('');
    if (Object.keys(found).length) {
      window.requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    sending.current = true;
    setBusy(true);
    let problem: string | null;
    let message = 'Files submitted. They appear once a moderator approves them.';
    if (files.length) problem = await uploadFiles();
    else {
      submissionKey.current ??= crypto.randomUUID();
      const result = await request<{ listed?: boolean }>('/api/resources', {
        method: 'POST', idempotencyKey: submissionKey.current, timeoutMs: 20_000,
        body: { semester: Number(semester), subjectName: subject.trim(), category, links: links.map(({ title, url }) => ({ title: title.trim(), url: url.trim() })) },
      });
      problem = result.ok ? null : say(result);
      if (result.ok) message = result.data.listed ? 'Shared. Your links are in the Study Vault now.' : 'Links submitted. They appear once a moderator approves them.';
    }
    sending.current = false;
    setBusy(false);
    setProgress('');
    if (problem) { setError(problem); return; }
    submissionKey.current = null;
    setLinks([{ key: nextKey.current++, title: '', url: '' }]);
    setSubject('');
    if (fileInput.current) fileInput.current.value = '';
    setDone(message);
    toast.success(message);
  }

  const field = (name: string) => ({ 'aria-invalid': Boolean(errors[name]) || undefined, 'aria-describedby': errors[name] ? `share-${name}-error` : undefined });
  const problem = (name: string) => errors[name] && <span className="field-error" id={`share-${name}-error`} role="alert">{errors[name]}</span>;
  const suggested = subjects.filter(item => String(item.semester) === semester);

  return (
    <form className="stack" ref={form} onSubmit={submit} noValidate aria-label="Share a resource">
      <p className="small muted">A moderator checks every upload. Then it is listed under its subject with your <Link href="/account">profile</Link> name as credit. Only share what you are allowed to share.</p>
      <div className="form-grid two">
        <label className="field"><span>Semester</span>
          <select className="input" value={semester} onChange={event => { edited(); setSemester(event.target.value); }}>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}</select>
        </label>
        <label className="field"><span>Category</span>
          <select className="input" value={category} onChange={event => { edited(); setCategory(event.target.value); }}>{RESOURCE_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
      </div>
      <div className="field">
        <label htmlFor="share-subject">Subject</label>
        <input id="share-subject" className="input" value={subject} maxLength={100} list="study-subjects" autoComplete="off" placeholder="Subject name or code" {...field('subject')} onChange={event => { edited('subject'); setSubject(event.target.value); }} />
        {problem('subject')}
        <datalist id="study-subjects">{suggested.map(item => <option key={item.code} value={item.name}>{item.code}</option>)}</datalist>
      </div>

      {!files.length && links.map((link, index) => (
        <fieldset key={link.key} className="stack stack-sm" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <legend className="sr-only">Link {index + 1}</legend>
          <div className="form-grid two">
            <div className="field">
              <label htmlFor={`share-title-${link.key}`}>Resource title</label>
              <input id={`share-title-${link.key}`} className="input" value={link.title} maxLength={180} placeholder={category === 'PYQ' ? 'e.g. DBMS T2 2024' : 'e.g. Unit 1 notes'} {...field(`title-${index}`)} onChange={event => setLink(index, 'title', event.target.value)} />
              {problem(`title-${index}`)}
            </div>
            <div className="field">
              <label htmlFor={`share-url-${link.key}`}>Google Drive link</label>
              <input id={`share-url-${link.key}`} className="input" type="url" value={link.url} maxLength={2048} placeholder="https://drive.google.com/..." {...field(`url-${index}`)} onChange={event => setLink(index, 'url', event.target.value)} />
              {problem(`url-${index}`)}
            </div>
          </div>
          {links.length > 1 && <Button variant="ghost" size="sm" disabled={busy} style={{ justifySelf: 'start' }} onClick={() => removeLink(index)}><Trash2 size={14} aria-hidden="true" /> Remove link {index + 1}</Button>}
        </fieldset>
      ))}
      {!files.length && <p className="field-help">Set each Drive file to “Anyone with the link – Viewer” so classmates can open it.</p>}

      <div className="field">
        <label htmlFor="share-files">Or upload files <span className="opt">(PDF, Word, PowerPoint; 20 MB each)</span></label>
        <input id="share-files" ref={fileInput} className="input" type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx" disabled={busy} {...field('files')} onChange={event => {
          const chosen = Array.from(event.target.files ?? []);
          const wrong = fileProblem(chosen);
          edited('files');
          if (wrong) { event.target.value = ''; setFiles([]); setErrors(current => ({ ...current, files: wrong })); } else setFiles(chosen);
        }} />
        {problem('files')}
        {files.length > 0 && <span className="field-help">{files.map(file => file.name).join(', ')} <button type="button" className="btn btn-ghost btn-xs" disabled={busy} onClick={() => { edited('files'); setFiles([]); if (fileInput.current) fileInput.current.value = ''; }}>Use links instead</button></span>}
      </div>

      {progress && <p className="small" role="status">{progress}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      {done && <div className="notice notice-success" role="status"><CheckCircle2 size={16} aria-hidden="true" /><div><strong>{done}</strong></div></div>}
      <div className="row" style={{ gap: 8 }}>
        <Button variant="brand" type="submit" loading={busy}><Upload size={16} aria-hidden="true" /> Submit for approval</Button>
        {!files.length && links.length < 30 && <Button variant="ghost" disabled={busy} onClick={() => { edited(); setLinks(rows => [...rows, { key: nextKey.current++, title: '', url: '' }]); }}><Plus size={15} aria-hidden="true" /> Add another link</Button>}
      </div>
    </form>
  );
}
