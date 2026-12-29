'use client';

import './careers.css';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BriefcaseBusiness, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, SkeletonCard, formatDate } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

const STATUSES = ['WISHLIST', 'APPLIED', 'ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN'] as const;
type Status = (typeof STATUSES)[number];
const ACTIVE: Status[] = ['WISHLIST', 'APPLIED', 'ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER'];
const LABEL: Record<Status, string> = {
  WISHLIST: 'Wishlist', APPLIED: 'Applied', ONLINE_ASSESSMENT: 'Online test', INTERVIEW: 'Interview',
  OFFER: 'Offer', REJECTED: 'Rejected', WITHDRAWN: 'Withdrawn',
};

type Application = {
  id: string; company: string; role: string; kind: 'INTERNSHIP' | 'FULL_TIME'; status: Status;
  location: string | null; url: string | null; deadline: string | null; appliedAt: string | null; notes: string | null; updatedAt: string;
};
type Draft = { company: string; role: string; kind: 'INTERNSHIP' | 'FULL_TIME'; status: Status; location: string; url: string; deadline: string; appliedAt: string; notes: string };

const emptyDraft: Draft = { company: '', role: '', kind: 'INTERNSHIP', status: 'APPLIED', location: '', url: '', deadline: '', appliedAt: '', notes: '' };
const toInput = (value: string | null) => (value ? value.slice(0, 10) : '');

/** Private application tracker: a board grouped by status, saved to the student's account. */
export function ApplicationBoard() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<Application[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const createIdempotencyKey = useRef<string | null>(null);
  const [formError, setFormError] = useState('');
  const [showClosed, setShowClosed] = useState(false);

  const load = useCallback(async () => {
    const result = await request<{ applications: Application[] }>('/api/careers/applications');
    if (result.ok) { setItems(result.data.applications); setLoadError(''); } else setLoadError(messageFor(result));
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<Status, Application[]>(STATUSES.map(status => [status, []]));
    for (const item of items ?? []) map.get(item.status)?.push(item);
    return map;
  }, [items]);
  const closedCount = (grouped.get('REJECTED')?.length ?? 0) + (grouped.get('WITHDRAWN')?.length ?? 0);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFormError('');
    const d = editing.draft;
    const body = {
      company: d.company, role: d.role, kind: d.kind, status: d.status,
      location: d.location || null, url: d.url || null, deadline: d.deadline || null, appliedAt: d.appliedAt || null, notes: d.notes || null,
    };
    const result = editing.id
      ? await request<{ application: Application }>(`/api/careers/applications/${editing.id}`, { method: 'PATCH', body })
      : await request<{ application: Application }>('/api/careers/applications', {
        method: 'POST',
        body,
        idempotencyKey: createIdempotencyKey.current ?? (createIdempotencyKey.current = crypto.randomUUID()),
      });
    setSaving(false);
    if (!result.ok) { setFormError(messageFor(result)); return; }
    if (!editing.id) createIdempotencyKey.current = null;
    const saved = result.data.application;
    setItems(current => editing.id ? (current ?? []).map(item => (item.id === saved.id ? saved : item)) : [saved, ...(current ?? [])]);
    toast.success(editing.id ? 'Application updated' : 'Application added');
    setEditing(null);
  };

  const move = async (item: Application, status: Status) => {
    setItems(current => (current ?? []).map(entry => (entry.id === item.id ? { ...entry, status } : entry)));
    const result = await request<{ application: Application }>(`/api/careers/applications/${item.id}`, { method: 'PATCH', body: { status } });
    if (!result.ok) {
      setItems(current => (current ?? []).map(entry => (entry.id === item.id ? item : entry)));
      toast.error(messageFor(result));
    }
  };

  const remove = async (item: Application) => {
    const answer = await confirm({ title: `Delete ${item.company} · ${item.role}?`, description: 'This removes it from your tracker. This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' });
    if (!answer.confirmed) return;
    const result = await request(`/api/careers/applications/${item.id}`, { method: 'DELETE' });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    setItems(current => (current ?? []).filter(entry => entry.id !== item.id));
    toast.success('Application deleted');
  };

  const openNew = (status: Status = 'APPLIED') => { createIdempotencyKey.current = null; setFormError(''); setEditing({ id: null, draft: { ...emptyDraft, status } }); };
  const openEdit = (item: Application) => {
    createIdempotencyKey.current = null;
    setFormError('');
    setEditing({ id: item.id, draft: { company: item.company, role: item.role, kind: item.kind, status: item.status, location: item.location ?? '', url: item.url ?? '', deadline: toInput(item.deadline), appliedAt: toInput(item.appliedAt), notes: item.notes ?? '' } });
  };
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    createIdempotencyKey.current = null;
    setEditing(current => (current ? { ...current, draft: { ...current.draft, [key]: value } } : current));
  };

  if (loadError) return <div className="notice notice-danger" role="alert"><div><strong>Could not load your applications.</strong><p className="small">{loadError}</p><Button size="sm" onClick={() => void load()}>Try again</Button></div></div>;
  if (!items) return <div className="grid grid-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>;

  const columns = showClosed ? [...ACTIVE, 'REJECTED', 'WITHDRAWN'] as Status[] : ACTIVE;

  return (
    <div className="stack">
      <div className="row-between">
        <p className="small muted on-sky">{items.length} application{items.length === 1 ? '' : 's'} · private to you</p>
        <div className="row" style={{ gap: 8 }}>
          {closedCount > 0 && <Button variant="ghost" size="sm" onClick={() => setShowClosed(value => !value)}>{showClosed ? 'Hide' : 'Show'} closed ({closedCount})</Button>}
          <Button variant="brand" onClick={() => openNew()}><Plus size={16} aria-hidden="true" /> Add application</Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title="Track your first application" description="Keep every internship and job in one place, from wishlist to offer, with deadlines and notes.">
          <Button variant="brand" onClick={() => openNew('WISHLIST')}>Add an application</Button>
        </EmptyState>
      ) : (
        <div className="kanban" role="list" aria-label="Applications by status">
          {columns.map(status => (
            <section key={status} className="kanban-col" role="listitem" aria-label={`${LABEL[status]}, ${grouped.get(status)?.length ?? 0} applications`}>
              <header className="kanban-col-head"><span>{LABEL[status]}</span><span className="badge">{grouped.get(status)?.length ?? 0}</span></header>
              <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {grouped.get(status)?.map(item => (
                  <li key={item.id} className="kanban-card">
                    <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <div className="list-item-title truncate">{item.company}</div>
                        <div className="list-item-meta truncate">{item.role} · {item.kind === 'INTERNSHIP' ? 'Internship' : 'Full-time'}</div>
                      </div>
                      <div className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
                        <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={() => openEdit(item)} aria-label={`Edit ${item.company}`}><Pencil size={14} /></button>
                        <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={() => void remove(item)} aria-label={`Delete ${item.company}`}><Trash2 size={14} /></button>
                      </div>
                    </div>
                    {item.deadline && <p className="tiny"><span className="badge badge-warm">Due {formatDate(item.deadline, { day: 'numeric', month: 'short' })}</span></p>}
                    <div className="row-between" style={{ gap: 6 }}>
                      <label className="sr-only" htmlFor={`status-${item.id}`}>Move {item.company} to</label>
                      <select id={`status-${item.id}`} className="input input-sm" value={item.status} onChange={event => void move(item, event.target.value as Status)}>
                        {STATUSES.map(option => <option key={option} value={option}>{LABEL[option]}</option>)}
                      </select>
                      {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-xs btn-icon" aria-label={`Open ${item.company} posting`}><ExternalLink size={14} /></a>}
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" className="kanban-add" onClick={() => openNew(status)}><Plus size={14} aria-hidden="true" /> Add</button>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit application' : 'Add application'}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="brand" type="submit" form="application-form" loading={saving}>Save</Button></>}
      >
        {editing && (
          <form id="application-form" className="stack" onSubmit={save} noValidate>
            <div className="form-grid two">
              <label className="field"><span>Company</span><input className="input" required maxLength={100} value={editing.draft.company} onChange={e => set('company', e.target.value)} /></label>
              <label className="field"><span>Role</span><input className="input" required maxLength={120} value={editing.draft.role} onChange={e => set('role', e.target.value)} /></label>
              <label className="field"><span>Type</span><select className="input" value={editing.draft.kind} onChange={e => set('kind', e.target.value as Draft['kind'])}><option value="INTERNSHIP">Internship</option><option value="FULL_TIME">Full-time</option></select></label>
              <label className="field"><span>Status</span><select className="input" value={editing.draft.status} onChange={e => set('status', e.target.value as Status)}>{STATUSES.map(option => <option key={option} value={option}>{LABEL[option]}</option>)}</select></label>
              <label className="field"><span>Deadline</span><input className="input" type="date" value={editing.draft.deadline} onChange={e => set('deadline', e.target.value)} /></label>
              <label className="field"><span>Applied on</span><input className="input" type="date" value={editing.draft.appliedAt} onChange={e => set('appliedAt', e.target.value)} /></label>
              <label className="field"><span>Location</span><input className="input" maxLength={100} value={editing.draft.location} onChange={e => set('location', e.target.value)} placeholder="Noida, Remote…" /></label>
              <label className="field"><span>Posting link</span><input className="input" type="url" maxLength={2048} value={editing.draft.url} onChange={e => set('url', e.target.value)} placeholder="https://" /></label>
            </div>
            <label className="field"><span>Notes</span><textarea className="input" rows={4} maxLength={4000} value={editing.draft.notes} onChange={e => set('notes', e.target.value)} placeholder="Referral, interview rounds, contacts…" /></label>
            {formError && <p className="field-error" role="alert">{formError}</p>}
          </form>
        )}
      </Dialog>
    </div>
  );
}
