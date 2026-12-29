'use client';

import { ChevronRight, FolderOpen, FolderPlus, HardDrive, Pencil, RefreshCw, Unplug } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, Skeleton, Stat, timeAgo } from '@/components/ui/display';
import { Button, Pagination, SearchInput, Switch } from '@/components/ui/interactive';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';
import type { DriveFileRow, DriveFolderRow, DriveOverview, FileStatus } from '@/lib/server/vault-admin';
import { BRANCHES } from '@/lib/study/branches.mjs';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { VAULT_KINDS, VAULT_KIND_LABEL, type VaultKind } from '@/lib/vault/classify.mjs';

const RESULT: Record<string, [tone: string, title: string, text: string]> = {
  connected: ['success', 'Google Drive is connected.', 'Now add the folders students should see.'],
  denied: ['warning', 'Google Drive was not connected.', 'Access was not allowed on the Google screen.'],
  'no-access': ['warning', 'Google Drive was not connected.', 'Tick the box that allows seeing Drive files, then try again.'],
  'api-off': ['danger', 'The Google Drive API is switched off.', 'Turn on "Google Drive API" for this project in the Google Cloud console, then connect again.'],
  unconfigured: ['danger', 'Google sign-in for Drive is not set up on this site.', 'Set DRIVE_VAULT_CLIENT_ID, DRIVE_VAULT_CLIENT_SECRET and DRIVE_VAULT_TOKEN_SECRET.'],
  forbidden: ['danger', 'Only an admin can connect Google Drive.', 'Ask an admin to do this.'],
  failed: ['danger', 'Google Drive could not be connected.', 'Please try again.'],
};

const SYNC_ERROR: Record<string, string> = {
  DRIVE_RECONNECT: 'Google needs this account to be connected again.',
  DRIVE_UNAUTHORIZED: 'Google needs this account to be connected again.',
  DRIVE_NOT_FOUND: 'The folder was deleted or is no longer shared with this account.',
  DRIVE_FORBIDDEN: 'This account is not allowed to open the folder.',
  DRIVE_API_DISABLED: 'The Google Drive API is switched off in the Google Cloud console.',
  DRIVE_BUSY: 'Google asked us to slow down. It continues by itself later.',
  DRIVE_UNAVAILABLE: 'Google Drive did not answer. It continues by itself later.',
  DRIVE_NOT_CONFIGURED: 'Google access is not set up on this site.',
};
const syncError = (code: string) => SYNC_ERROR[code] ?? 'The sync stopped with an error. Try it again.';

export function DriveLibraryAdmin({ admin, result }: { admin: boolean; result: string | null }) {
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion(value => value + 1), []);
  const notice = result ? RESULT[result] : null;
  return (
    <div className="stack stack-lg">
      {notice && <div className={`notice notice-${notice[0]}`} role="status"><div><strong>{notice[1]}</strong><p className="small">{notice[2]}</p></div></div>}
      {admin && <Accounts version={version} onChange={changed} />}
      <FileReview version={version} onChange={changed} />
    </div>
  );
}

function Accounts({ version, onChange }: { version: number; onChange: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [overview, setOverview] = useState<DriveOverview | null>(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState<{ id: string; email: string } | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void request<DriveOverview>('/api/admin/drive').then(response => {
      if (!alive) return;
      if (response.ok) { setOverview(response.data); setError(''); } else setError(messageFor(response));
    });
    return () => { alive = false; };
  }, [version]);

  /** Large folders take several rounds; each one picks up where the last stopped. */
  const sync = async (folder: { id: string; name: string }) => {
    setSyncing(folder.id);
    for (let round = 0; round < 60; round += 1) {
      const response = await request<{ state: string; files: number; error?: string }>(`/api/admin/drive/folders/${folder.id}/sync`, { method: 'POST', timeoutMs: 60_000 });
      if (!response.ok) { toast.error('Sync stopped', messageFor(response)); break; }
      onChange();
      if (response.data.state === 'partial') continue;
      if (response.data.state === 'done') toast.success(`${folder.name} is up to date`, `${response.data.files} files read.`);
      else if (response.data.state === 'busy') toast.success('Already syncing', 'This folder is being read right now.');
      else toast.error('Sync stopped', syncError(response.data.error ?? ''));
      break;
    }
    setSyncing(null);
  };

  const removeFolder = async (folder: DriveFolderRow) => {
    const answer = await confirm({ title: `Stop sharing ${folder.name}?`, description: 'Its files leave the Study Vault, and corrections made to them are lost. Nothing in Google Drive changes.', confirmLabel: 'Stop sharing', tone: 'danger' });
    if (!answer.confirmed) return;
    const response = await request(`/api/admin/drive/folders/${folder.id}`, { method: 'DELETE' });
    if (response.ok) { toast.success('Folder removed'); onChange(); } else toast.error('Folder was not removed', messageFor(response));
  };

  const disconnect = async (account: { id: string; email: string }) => {
    const answer = await confirm({ title: `Disconnect ${account.email}?`, description: 'All its folders leave the Study Vault, and corrections made to their files are lost. Nothing in Google Drive changes.', confirmLabel: 'Disconnect', tone: 'danger' });
    if (!answer.confirmed) return;
    const response = await request(`/api/admin/drive/accounts/${account.id}`, { method: 'DELETE' });
    if (response.ok) { toast.success('Account disconnected'); onChange(); } else toast.error('Account was not disconnected', messageFor(response));
  };

  const setAuto = async (folder: DriveFolderRow, autoPublish: boolean) => {
    const response = await request(`/api/admin/drive/folders/${folder.id}`, { method: 'PATCH', body: { autoPublish } });
    if (response.ok) onChange(); else toast.error('Not saved', messageFor(response));
  };

  if (error && !overview) return <div className="notice notice-danger" role="alert"><div><strong>Drive accounts could not be loaded.</strong><p className="small">{error}</p><Button size="sm" onClick={onChange}>Try again</Button></div></div>;
  if (!overview) return <div className="card stack" role="status"><span className="sr-only">Loading Drive accounts</span><Skeleton height={28} /><Skeleton height={28} /></div>;

  return (
    <section className="stack" aria-labelledby="drive-accounts">
      <div className="row-between">
        <h2 className="h3 on-sky" id="drive-accounts">Google accounts</h2>
        {overview.configured && <a className="btn btn-brand" href="/api/admin/drive/connect"><HardDrive size={16} aria-hidden="true" /> Connect a Google account</a>}
      </div>
      {!overview.configured && <div className="notice notice-danger" role="status"><div><strong>{RESULT.unconfigured[1]}</strong><p className="small">{RESULT.unconfigured[2]}</p></div></div>}
      <p className="small muted on-sky">The site can only read files, and only folders you add here are listed. Files stay in Google Drive.</p>
      {overview.accounts.length > 0 && (
        <div className="card grid grid-auto">
          <Stat label="Listed for students" value={overview.counts.PUBLISHED} />
          <Stat label="Waiting for a check" value={overview.counts.REVIEW} />
          <Stat label="Hidden" value={overview.counts.HIDDEN} />
          <Stat label="Removed from Drive" value={overview.counts.MISSING} />
        </div>
      )}
      {overview.accounts.length === 0 && overview.configured && <EmptyState icon={HardDrive} title="No Google account connected" description="Connect the account that holds the study material, then choose its folders." />}
      {overview.accounts.map(account => (
        <div key={account.id} className="card stack stack-sm">
          <div className="row-between">
            <h3 className="h4" style={{ overflowWrap: 'anywhere' }}>{account.email}</h3>
            <div className="row">
              {account.needsReconnect ? <a className="btn btn-brand btn-sm" href="/api/admin/drive/connect">Connect again</a> : <Button size="sm" onClick={() => setPicking(account)}><FolderPlus size={15} aria-hidden="true" /> Add a folder</Button>}
              <Button size="sm" variant="ghost" onClick={() => void disconnect(account)}><Unplug size={15} aria-hidden="true" /> Disconnect</Button>
            </div>
          </div>
          {account.folders.length === 0 ? <p className="small muted">No folders added yet, so nothing from this account is listed.</p> : (
            <ul className="list">
              {account.folders.map(folder => (
                <li key={folder.id} className="list-item" style={{ flexWrap: 'wrap' }}>
                  <div className="list-item-body" style={{ flexBasis: 220 }}>
                    <span className="list-item-title">{folder.name}</span>
                    <span className="list-item-meta">{folder.published} listed, {folder.review} waiting for a check. {folder.unfinished ? 'Still reading this folder.' : folder.lastSyncAt ? `Read ${timeAgo(folder.lastSyncAt)}.` : 'Not read yet.'}</span>
                    {folder.lastError && <span className="small" style={{ color: 'var(--danger)' }}>{syncError(folder.lastError)}</span>}
                  </div>
                  <span className="row small"><Switch checked={folder.autoPublish} label={`List recognised files from ${folder.name} automatically`} onChange={value => void setAuto(folder, value)} /> List recognised files automatically</span>
                  <Button size="sm" loading={syncing === folder.id || folder.syncing} disabled={syncing !== null} onClick={() => void sync(folder)}><RefreshCw size={15} aria-hidden="true" /> Sync now</Button>
                  <Button size="sm" variant="ghost" onClick={() => void removeFolder(folder)}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {picking && <FolderPicker account={picking} onClose={() => setPicking(null)} onAdded={folder => { setPicking(null); onChange(); void sync(folder); }} />}
    </section>
  );
}

type Crumb = { id: string; name: string };

function FolderPicker({ account, onClose, onAdded }: { account: { id: string; email: string }; onClose: () => void; onAdded: (folder: Crumb) => void }) {
  const toast = useToast();
  const [trail, setTrail] = useState<Crumb[]>([{ id: 'root', name: 'My Drive' }]);
  const here = trail[trail.length - 1];
  const [listing, setListing] = useState<{ id: string; folders?: Crumb[]; error?: string }>({ id: '' });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<{ folders: Crumb[] }>(`/api/admin/drive/accounts/${account.id}/browse?folder=${encodeURIComponent(here.id)}`, { signal: controller.signal, timeoutMs: 45_000 }).then(response => {
      if (controller.signal.aborted) return;
      setListing(response.ok ? { id: here.id, folders: response.data.folders } : { id: here.id, error: SYNC_ERROR[response.error] ?? messageFor(response) });
    });
    return () => controller.abort();
  }, [account.id, here.id]);

  const add = async () => {
    setAdding(true);
    const response = await request<{ folder: Crumb }>('/api/admin/drive/folders', { method: 'POST', body: { accountId: account.id, driveId: here.id }, timeoutMs: 45_000 });
    setAdding(false);
    if (response.ok) { toast.success(`${response.data.folder.name} added`, 'Reading its files now.'); onAdded(response.data.folder); }
    else toast.error('Folder was not added', SYNC_ERROR[response.error] ?? messageFor(response));
  };

  const ready = listing.id === here.id;
  const atTop = here.id === 'root' || here.id === 'shared';
  return (
    <Dialog open onClose={onClose} title="Add a folder" description={`Everything inside the folder you choose is read, including its subfolders. Account: ${account.email}`} size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="brand" loading={adding} disabled={atTop} onClick={() => void add()}>{atTop ? 'Open a folder first' : `Add ${here.name}`}</Button></>}>
      <div className="stack">
        <div className="chip-group" role="group" aria-label="Where to look">
          <button type="button" className="chip" aria-pressed={trail[0].id === 'root'} onClick={() => setTrail([{ id: 'root', name: 'My Drive' }])}>My Drive</button>
          <button type="button" className="chip" aria-pressed={trail[0].id === 'shared'} onClick={() => setTrail([{ id: 'shared', name: 'Shared with me' }])}>Shared with me</button>
        </div>
        <nav className="row small" aria-label="Folder path">
          {trail.map((crumb, index) => (
            <span key={crumb.id} className="row" style={{ gap: 4 }}>
              {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
              {index === trail.length - 1 ? <strong aria-current="location">{crumb.name}</strong> : <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTrail(trail.slice(0, index + 1))}>{crumb.name}</button>}
            </span>
          ))}
        </nav>
        {!ready ? <div className="stack" role="status"><span className="sr-only">Loading folders</span><Skeleton height={36} /><Skeleton height={36} /><Skeleton height={36} /></div>
          : listing.error ? <div className="notice notice-danger" role="alert"><div><strong>Folders could not be loaded.</strong><p className="small">{listing.error}</p></div></div>
          : listing.folders!.length === 0 ? <p className="small muted">{atTop ? 'There are no folders here.' : 'No more folders inside this one. You can add it as it is.'}</p>
          : <ul className="list">{listing.folders!.map(folder => <li key={folder.id} className="list-item"><button type="button" className="btn btn-ghost" style={{ justifyContent: 'flex-start', width: '100%' }} onClick={() => setTrail([...trail, folder])}><FolderOpen size={16} aria-hidden="true" /> {folder.name}</button></li>)}</ul>}
      </div>
    </Dialog>
  );
}

const STATUS_LABEL: Record<FileStatus, string> = { REVIEW: 'Waiting for a check', PUBLISHED: 'Listed', HIDDEN: 'Hidden', MISSING: 'Removed from Drive' };
type Listing = { files: DriveFileRow[]; page: number; pages: number; total: number };

function FileReview({ version, onChange }: { version: number; onChange: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<FileStatus>('REVIEW');
  const [query, setQuery] = useState('');
  const q = useDebouncedValue(query, 250).trim();
  const [page, setPage] = useState(1);
  const [answer, setAnswer] = useState<{ key: string; data?: Listing; error?: string }>({ key: '' });
  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState<DriveFileRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `/api/admin/drive/files?${new URLSearchParams({ status, page: String(page), ...(q ? { q } : {}) })}`;
  const key = `${version}|${url}`;

  useEffect(() => {
    const controller = new AbortController();
    void request<Listing>(url, { signal: controller.signal }).then(response => {
      if (controller.signal.aborted) return;
      setAnswer(prev => (response.ok ? { key, data: response.data } : { key, data: prev.data, error: messageFor(response) }));
      setPicked([]);
    });
    return () => controller.abort();
  }, [url, key]);

  const files = answer.data?.files ?? [];
  const chosen = files.filter(file => picked.includes(file.id));
  const change = async (ids: string[], next: 'PUBLISHED' | 'HIDDEN', done: string) => {
    setBusy(true);
    const response = await request<{ updated: number }>('/api/admin/drive/files', { method: 'PATCH', body: { ids, status: next } });
    setBusy(false);
    if (!response.ok) { toast.error('Nothing was changed', messageFor(response)); return; }
    toast.success(`${response.data.updated} ${response.data.updated === 1 ? 'file' : 'files'} ${done}`);
    onChange();
  };

  return (
    <section className="stack" aria-labelledby="drive-files">
      <h2 className="h3 on-sky" id="drive-files">Files</h2>
      <div className="chip-group" role="group" aria-label="Which files">
        {(Object.keys(STATUS_LABEL) as FileStatus[]).map(value => <button key={value} type="button" className="chip" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{STATUS_LABEL[value]}</button>)}
      </div>
      <div className="filters"><SearchInput value={query} onChange={value => { setQuery(value); setPage(1); }} label="Search files" placeholder="File name, folder or subject" /></div>
      {answer.error && <div className="notice notice-danger" role="alert"><div><strong>Files could not be loaded.</strong><p className="small">{answer.error}</p></div></div>}
      {!answer.data ? (!answer.error && <div className="card stack" role="status"><span className="sr-only">Loading files</span><Skeleton height={40} /><Skeleton height={40} /></div>)
        : files.length === 0 ? <EmptyState icon={FolderOpen} title={q ? 'No files match' : status === 'REVIEW' ? 'Nothing is waiting for a check' : 'No files here'} />
        : (
          <div className="card stack stack-sm" aria-busy={answer.key !== key}>
            <div className="row-between">
              <label className="field-inline small"><input type="checkbox" checked={chosen.length === files.length} onChange={event => setPicked(event.target.checked ? files.map(file => file.id) : [])} /> Select all on this page <span className="muted">({answer.data.total} in total)</span></label>
              {chosen.length > 0 && (
                <div className="row">
                  <Button size="sm" onClick={() => setEditing(chosen)}><Pencil size={14} aria-hidden="true" /> Edit {chosen.length}</Button>
                  {status !== 'PUBLISHED' && status !== 'MISSING' && <Button size="sm" variant="brand" loading={busy} onClick={() => void change(picked, 'PUBLISHED', 'listed')}>List {chosen.length}</Button>}
                  {status !== 'HIDDEN' && status !== 'MISSING' && <Button size="sm" loading={busy} onClick={() => void change(picked, 'HIDDEN', 'hidden')}>Hide {chosen.length}</Button>}
                </div>
              )}
            </div>
            <ul className="list">
              {files.map(file => (
                <li key={file.id} className="list-item">
                  <input type="checkbox" aria-label={`Select ${file.title}`} checked={picked.includes(file.id)} onChange={event => setPicked(prev => (event.target.checked ? [...prev, file.id] : prev.filter(id => id !== file.id)))} />
                  <div className="list-item-body">
                    {file.missing ? <span className="list-item-title">{file.title}</span> : <a className="list-item-title vault-file-title" href={`/api/vault/files/${file.id}`} target="_blank" rel="noopener noreferrer">{file.title}</a>}
                    <span className="list-item-meta" style={{ overflowWrap: 'anywhere' }}>{[file.folder, file.path].filter(Boolean).join(' / ')}</span>
                    <span className="small">{[VAULT_KIND_LABEL[file.kind as VaultKind], file.subject ?? 'No subject', file.semester ? `Semester ${file.semester}` : 'No semester', file.year, file.branches.join(', '), file.campus && `Sector ${file.campus}`].filter(Boolean).join(', ')}{file.edited ? ' (corrected by hand)' : ''}</span>
                  </div>
                  <Button size="sm" variant="ghost" aria-label={`Edit ${file.title}`} onClick={() => setEditing([file])}><Pencil size={15} aria-hidden="true" /></Button>
                </li>
              ))}
            </ul>
            <Pagination page={answer.data.page} pageCount={answer.data.pages} onChange={setPage} label="File pages" />
          </div>
        )}
      {editing && <FileEditor files={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChange(); }} />}
    </section>
  );
}

/** Corrects one file, or sets the same details on several at once. Only fields that were changed are sent. */
function FileEditor({ files, onClose, onSaved }: { files: DriveFileRow[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const shared = <K extends keyof DriveFileRow>(name: K) => (files.every(file => String(file[name]) === String(files[0][name])) ? files[0][name] : null);
  const start = {
    title: files.length === 1 ? files[0].title : '', subject: String(shared('subject') ?? ''), code: String(shared('code') ?? ''), kind: String(shared('kind') ?? ''),
    semester: String(shared('semester') ?? ''), year: String(shared('year') ?? ''), campus: String(shared('campus') ?? ''), branches: (shared('branches') as string[] | null) ?? [],
  };
  const [form, setForm] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = (name: 'title' | 'subject' | 'code' | 'kind' | 'semester' | 'year' | 'campus') => ({ value: form[name], onChange: (event: { target: { value: string } }) => setForm(prev => ({ ...prev, [name]: event.target.value })) });

  const save = async (publish: boolean) => {
    const set: Record<string, unknown> = {};
    if (form.title.trim() !== start.title && form.title.trim()) set.title = form.title.trim();
    if (form.subject !== start.subject) set.subject = form.subject.trim() || null;
    if (form.code !== start.code) set.code = form.code.trim() || null;
    if (form.kind !== start.kind && form.kind) set.kind = form.kind;
    if (form.semester !== start.semester) set.semester = form.semester ? Number(form.semester) : null;
    if (form.year !== start.year) set.year = form.year ? Number(form.year) : null;
    if (form.campus !== start.campus) set.campus = form.campus || null;
    if (form.branches.join() !== start.branches.join()) set.branches = form.branches;
    if (!Object.keys(set).length && !publish) { onClose(); return; }
    setSaving(true);
    const response = await request('/api/admin/drive/files', { method: 'PATCH', body: { ids: files.map(file => file.id), ...(Object.keys(set).length ? { set } : {}), ...(publish ? { status: 'PUBLISHED' } : {}) } });
    setSaving(false);
    if (response.ok) { toast.success('Saved'); onSaved(); } else setError(messageFor(response));
  };

  const listed = files.every(file => file.status === 'PUBLISHED' || file.missing);
  return (
    <Dialog open onClose={onClose} title={files.length === 1 ? 'Edit file details' : `Edit ${files.length} files`} description={files.length === 1 ? files[0].path : 'Blank fields differ between these files. Anything you fill in is set on all of them.'} size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant={listed ? 'brand' : 'secondary'} loading={saving} onClick={() => void save(false)}>Save</Button>{!listed && <Button variant="brand" loading={saving} onClick={() => void save(true)}>Save and list</Button>}</>}>
      <form className="stack" onSubmit={event => { event.preventDefault(); void save(false); }}>
        {error && <div className="notice notice-danger" role="alert"><div><strong>Not saved.</strong><p className="small">{error}</p></div></div>}
        {files.length === 1 && <label className="field"><span>Title</span><input className="input" maxLength={300} {...field('title')} /></label>}
        <div className="grid grid-auto">
          <label className="field"><span>Subject</span><input className="input" maxLength={120} {...field('subject')} /></label>
          <label className="field"><span>Subject code</span><input className="input" maxLength={20} {...field('code')} /></label>
          <label className="field"><span>Type</span><select className="select" {...field('kind')}>{!start.kind && <option value="">Keep as they are</option>}{VAULT_KINDS.map(kind => <option key={kind} value={kind}>{VAULT_KIND_LABEL[kind]}</option>)}</select></label>
          <label className="field"><span>Semester</span><select className="select" {...field('semester')}><option value="">Not set</option>{[1, 2, 3, 4, 5, 6, 7, 8].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="field"><span>Year</span><input className="input" type="number" min={2000} max={2039} inputMode="numeric" {...field('year')} /></label>
          <label className="field"><span>Campus</span><select className="select" {...field('campus')}><option value="">Both or not set</option><option value="62">Sector 62</option><option value="128">Sector 128</option></select></label>
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label">Branches (none means everyone)</legend>
          <div className="chip-group">
            {BRANCHES.map(branch => {
              const on = form.branches.includes(branch.code);
              return <button key={branch.code} type="button" className="chip" aria-pressed={on} onClick={() => setForm(prev => ({ ...prev, branches: on ? prev.branches.filter(code => code !== branch.code) : [...prev.branches, branch.code] }))}>{branch.short}</button>;
            })}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
