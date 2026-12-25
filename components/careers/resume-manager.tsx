'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, FileText, Star, Trash2 } from 'lucide-react';
import { useConfirm } from '@/components/ui/confirm';
import { EmptyState, SkeletonCard, formatDate } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';

type Resume = { id: string; title: string; url: string; notes: string | null; isPrimary: boolean; updatedAt: string };

/** Keeps links to resume versions (Drive, Overleaf…), with one marked primary. Files are never uploaded. */
export function ResumeManager() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<Resume[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const createIdempotencyKey = useRef<string | null>(null);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const result = await request<{ resumes: Resume[] }>('/api/careers/resumes');
    if (result.ok) { setItems(result.data.resumes); setLoadError(''); } else setLoadError(messageFor(result));
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    setFieldErrors({});
    const result = await request<{ resume: Resume }>('/api/careers/resumes', {
      method: 'POST',
      body: { title, url, notes: notes || null },
      idempotencyKey: createIdempotencyKey.current ?? (createIdempotencyKey.current = crypto.randomUUID()),
    });
    setSaving(false);
    if (!result.ok) {
      setFormError(messageFor(result));
      setFieldErrors(fieldErrorsFor(result));
      return;
    }
    createIdempotencyKey.current = null;
    setTitle(''); setUrl(''); setNotes('');
    toast.success('Resume version saved');
    await load();
  };

  const makePrimary = async (item: Resume) => {
    const previous = items;
    setItems(current => (current ?? []).map(entry => ({ ...entry, isPrimary: entry.id === item.id })));
    const result = await request(`/api/careers/resumes/${item.id}`, { method: 'PATCH', body: { isPrimary: true } });
    if (!result.ok) {
      setItems(previous);
      toast.error(messageFor(result));
      return;
    }
    toast.success(`“${item.title}” is now your primary resume`);
  };

  const remove = async (item: Resume) => {
    const answer = await confirm({ title: `Remove “${item.title}”?`, description: 'Only the saved link is removed; your file stays where it is.', confirmLabel: 'Remove', tone: 'danger' });
    if (!answer.confirmed) return;
    const previous = items;
    setItems(current => (current ?? []).filter(entry => entry.id !== item.id));
    const result = await request(`/api/careers/resumes/${item.id}`, { method: 'DELETE' });
    if (!result.ok) {
      setItems(previous);
      toast.error(messageFor(result));
      return;
    }
    toast.success('Resume version removed');
  };

  return (
    <div className="grid grid-2">
      <form className="card stack" onSubmit={add} noValidate>
        <div className="card-head"><div><h3>Save a resume version</h3><p>Paste a link to a PDF in Drive, Overleaf or similar. Make sure recruiters can view it.</p></div></div>
        <label className="field"><span>Name</span><input className="input" required maxLength={80} value={title} aria-invalid={Boolean(fieldErrors.title) || undefined} onChange={e => { createIdempotencyKey.current = null; setTitle(e.target.value); }} placeholder="e.g. SDE – backend focus" />{fieldErrors.title && <span className="field-error" role="alert">{fieldErrors.title}</span>}</label>
        <label className="field"><span>Link (https)</span><input className="input" type="url" required maxLength={2048} value={url} aria-invalid={Boolean(fieldErrors.url) || undefined} onChange={e => { createIdempotencyKey.current = null; setUrl(e.target.value); }} placeholder="https://drive.google.com/…" />{fieldErrors.url && <span className="field-error" role="alert">{fieldErrors.url}</span>}</label>
        <label className="field"><span>Notes</span><input className="input" maxLength={1000} value={notes} aria-invalid={Boolean(fieldErrors.notes) || undefined} onChange={e => { createIdempotencyKey.current = null; setNotes(e.target.value); }} placeholder="Which roles this version targets" /></label>
        {formError && <p className="field-error" role="alert">{formError}</p>}
        <Button variant="brand" type="submit" loading={saving} disabled={!title.trim() || !url.trim()} style={{ justifySelf: 'start' }}>Save version</Button>
      </form>
      <div className="stack">
        {loadError ? <div className="notice notice-danger" role="alert"><div><strong>Could not load resumes.</strong><p className="small">{loadError}</p></div></div>
          : !items ? <SkeletonCard />
            : items.length === 0 ? <EmptyState icon={FileText} title="No resume versions yet" description="Save a link to each version so you always send the right one." />
              : (
                <ul className="list card" style={{ padding: '4px 16px' }}>
                  {items.map(item => (
                    <li key={item.id} className="list-item">
                      <span className={`icon-tile icon-tile-sm ${item.isPrimary ? '' : 'icon-tile-ink'}`} aria-hidden="true"><FileText size={16} /></span>
                      <div className="list-item-body">
                        <div className="list-item-title truncate">{item.title} {item.isPrimary && <span className="badge badge-accent">Primary</span>}</div>
                        <div className="list-item-meta truncate">{item.notes ? `${item.notes} · ` : ''}updated {formatDate(item.updatedAt)}</div>
                      </div>
                      <div className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
                        <a className="btn btn-ghost btn-sm btn-icon" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title}`}><ExternalLink size={15} /></a>
                        {!item.isPrimary && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => void makePrimary(item)} aria-label={`Make ${item.title} primary`}><Star size={15} /></button>}
                        <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => void remove(item)} aria-label={`Remove ${item.title}`}><Trash2 size={15} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
      </div>
    </div>
  );
}
