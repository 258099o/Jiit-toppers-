'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { failureText, rateLimitText } from '@/lib/client/api-errors.mjs';
import Link from 'next/link';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { Pagination, usePaged } from '@/components/ui/interactive';
import { toDrivePreviewUrl } from '@/lib/drive-preview.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { messageFor, request } from '@/lib/client/request';

/** Resources the student saved for later, kept on the device and synced with their account. */
const SAVED_KEY = 'jiit-toppers:vault-saved:v1';
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every(x => typeof x === 'string');

type ResourceStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED';
type ResourceLinkInput = { title: string; url: string };
type ResourceFile = {
  id: string;
  title: string;
  originalName: string | null;
  reviewUrl?: string | null;
  status: ResourceStatus;
  duplicateFlag: boolean;
  rejectionNote: string | null;
  sourceUrl: string | null;
  reports?: { id: string; reason: string; reporter: { name: string | null } | null }[];
};
type Submission = {
  id: string;
  subjectName: string;
  semester: number;
  category: string;
  createdAt: string;
  uploader: { name: string | null };
  resources: ResourceFile[];
};
type CatalogueEntry = { id: string; title: string; subject: string; semester: number; category: string; driveUrl: string; uploaderName: string };
/** The subjects suggested while sharing a resource; the server passes these so the full link list stays out of the browser bundle. */
export type SubjectOption = { code: string; name: string; semester: number };
type Snapshot = { submissions: Submission[]; isAdmin: boolean; pendingReports: number; pagination?: { page: number; limit: number; hasMore: boolean } };

const CATEGORIES = [
  ['NOTE', 'Notes'], ['PYQ', 'Previous-year papers'], ['ASSIGNMENT', 'Assignments'],
  ['LAB', 'Lab files'], ['TUTORIAL', 'Tutorials'], ['BOOK', 'Books'],
  ['CHEAT_SHEET', 'Cheat sheets'], ['OTHER', 'Other'],
];

function isGoogleDriveUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['drive.google.com', 'docs.google.com'].includes(url.hostname.toLowerCase())
      && !url.username && !url.password && (!url.port || url.port === '443');
  } catch {
    return false;
  }
}

/** view="browse" lists approved resources (and admin queues); view="submit" shows the submission form. */
export function ResourceLibrary({ view = 'browse', initialCategory = 'ALL', initialQuery = '', subjects = [] }: { view?: 'browse' | 'submit'; initialCategory?: string; initialQuery?: string; subjects?: SubjectOption[] }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [snapshot, setSnapshot] = useState<Snapshot>({ submissions: [], isAdmin: false, pendingReports: 0 });
  const [catalogue, setCatalogue] = useState<CatalogueEntry[]>([]);
  const [catalogueStatus, setCatalogueStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    if (view !== 'browse') return;
    const controller = new AbortController();
    void fetch('/api/resources/catalogue', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Catalogue unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) { setCatalogue(data.resources); setCatalogueStatus('ready'); }
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogueStatus('error'); });
    return () => controller.abort();
  }, [view]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [links, setLinks] = useState<ResourceLinkInput[]>([{ title: '', url: '' }]);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState('');
  const [semester, setSemester] = useState('1');
  const [subjectName, setSubjectName] = useState('');
  const [category, setCategory] = useState(initialCategory === 'ALL' ? 'NOTE' : initialCategory);
  const [submitting, setSubmitting] = useState(false);
  const submissionKey = useRef<string | null>(null);
  const [tab, setTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'REPORTS'>('PENDING');
  const [reportingId, setReportingId] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [resourceQuery, setResourceQuery] = useState(initialQuery);
  const debouncedResourceQuery = useDebouncedValue(resourceQuery, 200);
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [preview, setPreview] = useState<{ title: string; src: string; href: string } | null>(null);
  const [saved, setSaved] = useLocalStorageState<string[]>(SAVED_KEY, [], isIdList);
  const [savedOnly, setSavedOnly] = useState(false);
  const toggleSaved = (id: string) => setSaved(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [id, ...prev].slice(0, 500)));

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/resources?page=1&limit=50', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) {
        if ((response.status === 401 || response.status === 403 || response.status === 503) && view === 'browse') {
          setError('');
          return;
        }
        throw new Error(rateLimitText(data) ? rateLimitText(data)! : data.error === 'AUTH_REQUIRED' ? 'Sign in to access the resource library.' : data.error || 'Could not load resources.');
      }
      setSnapshot(data as Snapshot);
      setError('');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not load resources.';
      setError(message);
      if (view === 'submit') toast.error('Something went wrong', message);
    } finally {
      setLoading(false);
    }
  }, [toast, view]);

  useEffect(() => {
    void Promise.resolve().then(() => refresh());
  }, [refresh]);


  async function loadMore() {
    if (!snapshot.pagination?.hasMore || loadingMore) return;
    const nextPage = snapshot.pagination.page + 1;
    const limit = snapshot.pagination.limit;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/resources?page=${nextPage}&limit=${limit}`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(rateLimitText(data) || data.error || 'Could not load more resources.');
      setSnapshot(current => {
        const existingIds = new Set(current.submissions.map(group => group.id));
        return {
          ...data,
          submissions: [
            ...current.submissions,
            ...(data as Snapshot).submissions.filter(group => !existingIds.has(group.id)),
          ],
        } as Snapshot;
      });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not load more resources.';
      setError(message);
      toast.error('Could not load more resources', message);
    } finally {
      setLoadingMore(false);
    }
  }

  const filteredCatalogEntries = useMemo(() => {
    const query = debouncedResourceQuery.trim().toLowerCase();
    return catalogue.filter(item =>
      (semesterFilter === 'ALL' || String(item.semester) === semesterFilter)
      && (categoryFilter === 'ALL' || item.category === categoryFilter)
      && (!savedOnly || saved.includes('catalogue:' + item.id))
      && (!query || (item.subject + ' ' + item.title + ' ' + item.category).toLowerCase().includes(query)),
    );
  }, [catalogue, semesterFilter, categoryFilter, savedOnly, saved, debouncedResourceQuery]);

  const visibleSubmissions = useMemo(() => {
    const query = debouncedResourceQuery.trim().toLowerCase();
    return snapshot.submissions
      .filter(group => (semesterFilter === 'ALL' || String(group.semester) === semesterFilter)
        && (categoryFilter === 'ALL' || group.category === categoryFilter)
        && (!query || group.subjectName.toLowerCase().includes(query)
          || group.resources.some(resource => resource.title.toLowerCase().includes(query))))
      .map(group => ({
        ...group,
        resources: group.resources.filter(resource =>
          snapshot.isAdmin && tab === 'REPORTS'
            ? Boolean(resource.reports?.length)
            : resource.status === (snapshot.isAdmin ? tab : 'APPROVED'))
          .filter(resource => !savedOnly || saved.includes(resource.id)),
      }))
      .filter(group => group.resources.length > 0);
  }, [snapshot.submissions, snapshot.isAdmin, tab, debouncedResourceQuery, semesterFilter, categoryFilter, savedOnly, saved]);

  const paged = usePaged(visibleSubmissions, 8, [tab, debouncedResourceQuery, semesterFilter, categoryFilter].join('|'));

  function showNotice(message: string) {
    toast.success(message);
    setNotice(message);
    window.setTimeout(() => setNotice(current => current === message ? '' : current), 4000);
  }

  function showError(message: string) {
    setError(message);
    toast.error('Something went wrong', message);
  }

  function updateLink(index: number, field: keyof ResourceLinkInput, value: string) {
    submissionKey.current = null;
    setLinks(current => current.map((link, linkIndex) => linkIndex === index ? { ...link, [field]: value } : link));
  }

  function addLink() {
    submissionKey.current = null;
    if (links.length < 30) setLinks(current => [...current, { title: '', url: '' }]);
  }

  function removeLink(index: number) {
    submissionKey.current = null;
    setLinks(current => current.length === 1 ? [{ title: '', url: '' }] : current.filter((_, linkIndex) => linkIndex !== index));
  }

  async function submitLinks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectName.trim()) return;
    if (files.length) {
      setSubmitting(true); setError('');
      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setProgress('Uploading ' + (i + 1) + ' of ' + files.length);
          const init = await fetch('/api/resources/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ semester: Number(semester), subjectName: subjectName.trim(), category, name: file.name, size: file.size }) });
          const data = await init.json();
          if (!init.ok) throw new Error(rateLimitText(data) || data.error || 'Could not start upload');
          try {
            const uploaded = await fetch(data.url, { method: 'PUT', headers: { 'Content-Type': data.mime }, body: file });
            if (!uploaded.ok) throw new Error('Upload failed: ' + file.name);
            const finalized = await fetch('/api/resources/upload/' + encodeURIComponent(data.id), { method: 'POST' });
            if (!finalized.ok) throw new Error(await failureText(finalized, 'Could not verify upload: ' + file.name));
          } catch (error) {
            await fetch('/api/resources/' + encodeURIComponent(data.id), { method: 'DELETE' }).catch(() => null);
            throw error;
          }
          setFiles(current => current.filter(item => item !== file));
        }
        showNotice('Files submitted for admin review.'); await refresh();
      } catch (caught) { showError(caught instanceof Error ? caught.message : 'Upload failed'); }
      finally { setSubmitting(false); setProgress(''); }
      return;
    }
    if (!links.length) return;
    const invalidLink = links.find(link => !link.title.trim() || !isGoogleDriveUrl(link.url.trim()));
    if (invalidLink) {
      showError('Add a title and a valid HTTPS Google Drive or Google Docs link for every resource.');
      return;
    }

    setSubmitting(true);
    setError('');
    const idempotencyKey = submissionKey.current ?? (submissionKey.current = crypto.randomUUID());
    try {
      const response = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey, 'X-Request-Id': crypto.randomUUID() },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          semester: Number(semester),
          subjectName: subjectName.trim(),
          category,
          links: links.map(link => ({ title: link.title.trim(), url: link.url.trim() })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(rateLimitText(data) || data.error || 'Submission failed.');
      submissionKey.current = null;
      setLinks([{ title: '', url: '' }]);
      setSubjectName('');
      showNotice(data.listed ? 'Shared. Your links are in the Study Vault now.' : 'Google Drive links submitted. They will appear after admin approval.');
      await refresh();
    } catch (caught) {
      showError(caught instanceof Error ? caught.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function moderate(resourceId: string, action: 'APPROVE' | 'REJECT' | 'REMOVE') {
    let rejectionNote = '';
    let sourceUrl: string | undefined;
    if (action === 'APPROVE' && snapshot.submissions.some(group => group.resources.some(resource => resource.id === resourceId && resource.reviewUrl))) {
      const answer = await confirm({ title: 'Publish reviewed file', confirmLabel: 'Approve', requireReason: { label: 'Approved Google Drive link', maxLength: 2048 } });
      if (!answer.confirmed) return;
      sourceUrl = answer.reason.trim();
      if (!isGoogleDriveUrl(sourceUrl)) { showError('Enter a valid Google Drive link.'); return; }
    }
    if (action === 'REJECT' || action === 'REMOVE') {
      const answer = await confirm({
        title: action === 'REJECT' ? 'Reject this submission?' : 'Remove this resource?',
        description: action === 'REJECT' ? 'The student will see that it was not approved.' : 'It will no longer be visible in the vault.',
        confirmLabel: action === 'REJECT' ? 'Reject' : 'Remove',
        tone: 'danger',
        requireReason: action === 'REJECT' ? { label: 'Reason (optional)', optional: true, maxLength: 500 } : undefined,
      });
      if (!answer.confirmed) return;
      rejectionNote = answer.reason;
    }
    const response = await request('/api/resources/' + encodeURIComponent(resourceId), { method: 'PATCH', body: { action, rejectionNote, sourceUrl } });
    if (!response.ok) { showError(response.message ?? messageFor(response)); return; }
    showNotice(action === 'APPROVE' ? 'Resource approved.' : action === 'REJECT' ? 'Resource rejected.' : 'Resource removed.');
    await refresh();
  }

  async function editTitle(resource: ResourceFile) {
    const answer = await confirm({ title: 'Edit resource title', confirmLabel: 'Save title', requireReason: { label: 'Title', initialValue: resource.title, maxLength: 160 } });
    const title = answer.reason.trim();
    if (!answer.confirmed || !title || title === resource.title) return;
    const response = await request('/api/resources/' + encodeURIComponent(resource.id), { method: 'PATCH', body: { action: 'UPDATE_TITLE', title } });
    if (!response.ok) { showError(response.status && response.status !== 429 ? 'Could not update resource title.' : messageFor(response)); return; }
    showNotice('Resource title updated.');
    await refresh();
  }

  async function deleteResource(resource: ResourceFile) {
    const answer = await confirm({ title: 'Delete this resource link?', description: 'This permanently removes it from the vault. This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' });
    if (!answer.confirmed) return;
    const response = await request('/api/resources/' + encodeURIComponent(resource.id), { method: 'DELETE' });
    if (!response.ok) { showError(response.status && response.status !== 429 ? 'Could not delete resource.' : messageFor(response)); return; }
    showNotice('Resource deleted.');
    await refresh();
  }

  async function reportResource(resourceId: string) {
    const response = await request('/api/resources/' + encodeURIComponent(resourceId) + '/report', { method: 'POST', body: { reason: reportReason } });
    if (!response.ok) { showError(response.message ?? messageFor(response)); return; }
    setReportingId('');
    setReportReason('');
    showNotice('Report sent to admins.');
    await refresh();
  }

  async function resolveReport(resourceId: string, reportId: string) {
    const response = await request('/api/resources/' + encodeURIComponent(resourceId), { method: 'PATCH', body: { action: 'RESOLVE_REPORT', reportId } });
    if (!response.ok) { showError(response.status && response.status !== 429 ? 'Could not resolve report.' : messageFor(response)); return; }
    showNotice('Report marked as reviewed.');
    await refresh();
  }

  if (view === 'submit' && error === 'Sign in to access the resource library.') {
    return <section className="jt-source-panel"><h2>Sign in to access Study Vault</h2><p>Sign in to browse, submit and report academic resources.</p><Link className="jt-primary jt-link-button" href="/sign-in">Sign in</Link></section>;
  }

  return <section className="jt-resource-library" aria-labelledby="resource-library-title" aria-busy={loading}>
    <div className="jt-source-heading">
      <div><span className="jt-kicker">COMMUNITY STUDY VAULT</span><h2 id="resource-library-title">Academic resources</h2></div>
      <p>Share Google Drive resources with classmates. Every link is checked by an admin before students can access it.</p>
    </div>

    {view === 'submit' && <form className="jt-card jt-resource-upload" onSubmit={submitLinks}>
      <h3>Submit resources</h3>
      <div className="jt-resource-form-grid">
        <label>Semester<select value={semester} onChange={event => { submissionKey.current = null; setSemester(event.target.value); }}>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}</select></label>
        <label>Subject<input value={subjectName} onChange={event => { submissionKey.current = null; setSubjectName(event.target.value); }} maxLength={100} placeholder="Subject name or code" list="study-subjects" required /></label>
        <datalist id="study-subjects">{subjects.filter(s => String(s.semester) === semester).map(s => <option key={s.code} value={s.name}>{s.code}</option>)}</datalist>
        <label>Category<select value={category} onChange={event => { submissionKey.current = null; setCategory(event.target.value); }}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>

      <p className="jt-lead">Choose files or paste Google Drive or Google Docs links. Set sharing access to “Anyone with the link – Viewer” so classmates can open approved resources.</p>
      <label>Upload files (PDF, DOC/DOCX, PPT/PPTX; 20 MB each)<input type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx" disabled={submitting} onChange={event => {
        const selected = Array.from(event.target.files ?? []);
        if (selected.length > 10 || selected.some(file => !/\.(pdf|docx?|pptx?)$/i.test(file.name) || file.size < 1 || file.size > 20 * 1024 * 1024)) { showError('Select up to 10 supported files, each no larger than 20 MB.'); event.target.value = ''; return; }
        setFiles(selected); setError('');
      }} /></label>
      {files.length > 0 && <p>{files.map(file => file.name).join(', ')}</p>}
      {progress && <p role="status">{progress}</p>}
      {!files.length && links.map((link, index) => <div className="jt-resource-link-entry" key={index}>
        <div className="jt-resource-form-grid">
          <label>Resource title<input value={link.title} onChange={event => updateLink(index, 'title', event.target.value)} maxLength={180} placeholder="e.g. Unit 1 notes" required /></label>
          <label>Google Drive link<input type="url" value={link.url} onChange={event => updateLink(index, 'url', event.target.value)} maxLength={2048} placeholder="https://drive.google.com/..." required /></label>
        </div>
        {links.length > 1 && <button type="button" onClick={() => removeLink(index)}>Remove link</button>}
      </div>)}
      <p className="jt-resource-credit">Once a moderator approves it, everyone sees it under its semester and subject with your name from your <Link href="/account">profile</Link> as credit.</p>
      <div className="jt-resource-actions">
        <button type="button" onClick={addLink} disabled={Boolean(files.length) || links.length >= 30}>Add another link</button>
        <button className="jt-primary" type="submit" disabled={submitting || !subjectName.trim() || (!files.length && links.some(link => !link.title.trim() || !link.url.trim()))}>{submitting ? 'Submitting…' : 'Submit for approval'}</button>
      </div>
    </form>}

    {view === 'submit' && notice && <p className="jt-resource-notice" role="status">{notice}</p>}
    {view === 'submit' && error && <p className="jt-resource-error" role="alert">{error}</p>}
    {view === 'browse' && <>
    <div className="jt-resource-filters">
      <input aria-label="Search resources" value={resourceQuery} onChange={event => setResourceQuery(event.target.value)} placeholder="Search subject or resource title" />
      <select aria-label="Filter by semester" value={semesterFilter} onChange={event => setSemesterFilter(event.target.value)}><option value="ALL">All semesters</option>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}</select>
      <select aria-label="Filter by category" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="ALL">All categories</option>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      {!snapshot.isAdmin && <button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly(v => !v)}>{savedOnly ? 'Showing saved' : `Saved (${saved.length})`}</button>}
    </div>

    <div className="jt-card">
      <h3>Published Study Vault catalogue ({filteredCatalogEntries.length} {filteredCatalogEntries.length === 1 ? 'material' : 'materials'})</h3>
      {catalogueStatus === 'loading' && <p role="status">Loading published materials…</p>}
      {catalogueStatus === 'error' && <p role="status">Published materials could not be loaded. Check your connection and reload the page.</p>}
      {catalogueStatus === 'ready' && filteredCatalogEntries.length === 0 && <p>No curated materials match the active filters.</p>}
      {filteredCatalogEntries
        .slice(0, 100).map(item => <article className="jt-resource-file" key={item.id}>
          <div className="jt-resource-file-info"><strong>{item.title}</strong><span>Semester {item.semester} · {item.subject} · {item.category}</span><span>Shared by {item.uploaderName}</span></div>
          <div className="jt-resource-actions"><PreviewLinks title={item.title} url={item.driveUrl} onPreview={setPreview} /><button type="button" aria-pressed={saved.includes('catalogue:' + item.id)} onClick={() => toggleSaved('catalogue:' + item.id)}>{saved.includes('catalogue:' + item.id) ? 'Saved' : 'Save'}</button></div>
        </article>)}
      {filteredCatalogEntries.length > 100 && <p>Showing first 100 of {filteredCatalogEntries.length} matching materials. Refine your search or semester filter to narrow results.</p>}
    </div>
    {snapshot.isAdmin && <div className="jt-resource-admin">
      <div className="jt-resource-tabs" role="tablist" aria-label="Admin resource filters">
        {(['PENDING', 'APPROVED', 'REJECTED', 'REPORTS'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>{value === 'REPORTS' ? 'Reports (' + snapshot.pendingReports + ')' : value === 'PENDING' ? 'Pending (' + snapshot.submissions.reduce((count, group) => count + group.resources.filter(resource => resource.status === 'PENDING').length, 0) + ')' : value[0] + value.slice(1).toLowerCase()}</button>)}
      </div>
    </div>}

    {notice && <p className="jt-resource-notice" role="status">{notice}</p>}
    {error && <p className="jt-resource-error" role="alert">{error === 'RESOURCES_UNAVAILABLE' ? 'Community submissions are temporarily unavailable. Published catalogue materials are loaded separately.' : error}</p>}
    {loading ? <div className="jt-resource-skeleton-list" role="status" aria-label="Loading resources"><span className="sr-only">Loading resources…</span>{[0, 1, 2].map(item => <div className="jt-card jt-resource-skeleton" key={item}><span /><span /><span /></div>)}</div> : visibleSubmissions.length === 0
      ? <div className="jt-card"><h3>{snapshot.isAdmin ? 'Nothing in this section yet' : 'No approved resources yet'}</h3><p>{snapshot.isAdmin ? 'New student submissions will appear here for review.' : 'Be the first to contribute useful study material.'}</p></div>
      : <div className="jt-resource-submissions">{paged.pageItems.map(group => <article className="jt-card jt-resource-submission" key={group.id}>
        <div className="jt-resource-group-head">
          <div><span className="jt-kicker">SEMESTER {group.semester} · {group.category.replace('_', ' ')}</span><h3>{group.subjectName}</h3></div>
          <span className="jt-pill">Uploaded by {group.uploader.name || 'JIIT Student'}</span>
        </div>
        <div className="jt-resource-file-list">{group.resources.map(resource => <div className="jt-resource-file" key={resource.id}>
          <div className="jt-resource-file-info">
            <strong>{resource.title}</strong>
            <span>{resource.status.toLowerCase()}{resource.duplicateFlag ? ' · possible duplicate' : ''}</span>
            {resource.rejectionNote && <small>{resource.rejectionNote}</small>}
            {resource.duplicateFlag && snapshot.isAdmin && <small className="jt-resource-warning">Possible duplicate — review before approval.</small>}
          </div>
          <div className="jt-resource-actions">
            {snapshot.isAdmin && resource.reviewUrl && <a href={resource.reviewUrl} target="_blank" rel="noopener noreferrer">Review private file</a>}
            {resource.sourceUrl && (resource.status === 'APPROVED' || snapshot.isAdmin) && <PreviewLinks title={resource.title} url={resource.sourceUrl} onPreview={setPreview} />}
            {snapshot.isAdmin && resource.status === 'PENDING' && <><button type="button" onClick={() => void moderate(resource.id, 'APPROVE')}>Approve</button><button type="button" onClick={() => void moderate(resource.id, 'REJECT')}>Reject</button></>}
            {snapshot.isAdmin && <><button type="button" onClick={() => void editTitle(resource)}>Edit title</button><button type="button" onClick={() => void deleteResource(resource)}>Delete</button></>}
            {!snapshot.isAdmin && resource.status === 'PENDING' && <button type="button" onClick={() => void deleteResource(resource)}>Delete</button>}
            {!snapshot.isAdmin && resource.status === 'APPROVED' && <button type="button" aria-pressed={saved.includes(resource.id)} onClick={() => toggleSaved(resource.id)}>{saved.includes(resource.id) ? 'Saved' : 'Save'}</button>}
            {!snapshot.isAdmin && resource.status === 'APPROVED' && <button type="button" onClick={() => { setReportingId(resource.id); setReportReason(''); }}>Report</button>}
          </div>
          {reportingId === resource.id && <div className="jt-resource-report-form"><label>Why are you reporting this resource?<textarea value={reportReason} onChange={event => setReportReason(event.target.value)} maxLength={300} placeholder="Incorrect content, duplicate, inappropriate link…" /></label><button type="button" disabled={reportReason.trim().length < 3} onClick={() => void reportResource(resource.id)}>Send report</button><button type="button" onClick={() => setReportingId('')}>Cancel</button></div>}
          {snapshot.isAdmin && resource.reports?.map(report => <div className="jt-resource-report" key={report.id}><span>Report by {report.reporter?.name || 'Student'}: {report.reason}</span><button type="button" onClick={() => void resolveReport(resource.id, report.id)}>Mark reviewed</button></div>)}
        </div>)}</div>
      </article>)}</div>}
    <Pagination page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} label="Resource pages" />
    {snapshot.pagination?.hasMore && <div className="jt-resource-load-more">
      <button type="button" onClick={() => void loadMore()} disabled={loadingMore}>
        {loadingMore ? 'Loading more…' : 'Load more resources'}
      </button>
    </div>}
    </>}
    <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title ?? 'Preview'} size="lg" footer={preview ? <a className="btn btn-secondary" href={preview.href} target="_blank" rel="noopener noreferrer">Open in Google Drive</a> : null}>
      {preview && <iframe className="drive-frame" src={preview.src} title={'Preview of ' + preview.title} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" referrerPolicy="no-referrer" />}
      <p className="tiny muted">If the preview is blank, the owner may not have shared it as “Anyone with the link”.</p>
    </Dialog>
  </section>;
}

function PreviewLinks({ title, url, onPreview }: { title: string; url: string; onPreview: (value: { title: string; src: string; href: string }) => void }) {
  const src = toDrivePreviewUrl(url);
  return <>
    {src && <button type="button" onClick={() => onPreview({ title, src, href: url })}>Preview</button>}
    <a href={url} target="_blank" rel="noopener noreferrer">Open in Drive</a>
  </>;
}
