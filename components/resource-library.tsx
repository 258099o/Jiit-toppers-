'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rateLimitText } from '@/lib/client/api-errors.mjs';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { Pagination, usePaged } from '@/components/ui/interactive';
import { toDrivePreviewUrl } from '@/lib/drive-preview.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { messageFor, request } from '@/lib/client/request';
import { RESOURCE_CATEGORIES, isDriveLink, shareMessage } from '@/lib/resources/share-form.mjs';

/** Resources the student saved for later, kept on the device and synced with their account. */
const SAVED_KEY = 'jiit-toppers:vault-saved:v1';
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every(x => typeof x === 'string');

type ResourceStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED';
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
type Snapshot = { submissions: Submission[]; isAdmin: boolean; pendingReports: number; pagination?: { page: number; limit: number; hasMore: boolean } };

/** What students shared, with their own pending items; moderators also get the review queues. */
export function ResourceLibrary({ initialCategory = 'ALL', initialQuery = '' }: { initialCategory?: string; initialQuery?: string }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [snapshot, setSnapshot] = useState<Snapshot>({ submissions: [], isAdmin: false, pendingReports: 0 });
  const [catalogue, setCatalogue] = useState<CatalogueEntry[]>([]);
  const [catalogueStatus, setCatalogueStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/resources/catalogue', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Catalogue unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) { setCatalogue(data.resources); setCatalogueStatus('ready'); }
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogueStatus('error'); });
    return () => controller.abort();
  }, []);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'REPORTS'>('PENDING');
  const [reportingId, setReportingId] = useState('');
  const [reportReason, setReportReason] = useState('');
  // One change at a time: every action button waits for the last one, and a second press is ignored.
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const run = async (work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try { await work(); } finally { working.current = false; setBusy(false); }
  };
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
        if (response.status === 401 || response.status === 403) {
          setError('');
          return;
        }
        throw new Error(rateLimitText(data) ?? shareMessage(data.error) ?? 'Could not load resources.');
      }
      setSnapshot(data as Snapshot);
      setError('');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not load resources.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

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
      if (!response.ok) throw new Error(rateLimitText(data) ?? shareMessage(data.error) ?? 'Could not load more resources.');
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
            // Students also see their own uploads that wait for review or were turned down, with the reason.
            : snapshot.isAdmin ? resource.status === tab : resource.status !== 'REMOVED')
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

  async function moderate(resourceId: string, action: 'APPROVE' | 'REJECT' | 'REMOVE') {
    let rejectionNote = '';
    let sourceUrl: string | undefined;
    if (action === 'APPROVE' && snapshot.submissions.some(group => group.resources.some(resource => resource.id === resourceId && resource.reviewUrl))) {
      const answer = await confirm({ title: 'Publish reviewed file', confirmLabel: 'Approve', requireReason: { label: 'Approved Google Drive link', maxLength: 2048 } });
      if (!answer.confirmed) return;
      sourceUrl = answer.reason.trim();
      if (!isDriveLink(sourceUrl)) { showError('Enter a valid Google Drive link.'); return; }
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
    if (!response.ok) { showError(response.message ?? shareMessage(response.error) ?? messageFor(response)); return; }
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
    if (!response.ok) { showError(response.message ?? shareMessage(response.error) ?? messageFor(response)); return; }
    setReportingId('');
    setReportReason('');
    showNotice('Report sent. A moderator will check it.');
    await refresh();
  }

  async function resolveReport(resourceId: string, reportId: string) {
    const response = await request('/api/resources/' + encodeURIComponent(resourceId), { method: 'PATCH', body: { action: 'RESOLVE_REPORT', reportId } });
    if (!response.ok) { showError(response.status && response.status !== 429 ? 'Could not resolve report.' : messageFor(response)); return; }
    showNotice('Report marked as reviewed.');
    await refresh();
  }

  return <section className="jt-resource-library" aria-labelledby="resource-library-title" aria-busy={loading}>
    <div className="jt-source-heading">
      <div><span className="jt-kicker">COMMUNITY STUDY VAULT</span><h2 id="resource-library-title">Academic resources</h2></div>
      <p>Share Google Drive resources with classmates. Every link is checked by a moderator before students can access it.</p>
    </div>

    <div className="jt-resource-filters">
      <input aria-label="Search resources" value={resourceQuery} onChange={event => setResourceQuery(event.target.value)} placeholder="Search subject or resource title" />
      <select aria-label="Filter by semester" value={semesterFilter} onChange={event => setSemesterFilter(event.target.value)}><option value="ALL">All semesters</option>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}</select>
      <select aria-label="Filter by category" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="ALL">All categories</option>{RESOURCE_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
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
    {error && <p className="jt-resource-error" role="alert">{error}</p>}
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
            <span>{!snapshot.isAdmin && resource.status === 'PENDING' ? 'Waiting for a moderator' : !snapshot.isAdmin && resource.status === 'REJECTED' ? 'Not approved' : resource.status.toLowerCase()}{resource.duplicateFlag ? ' · possible duplicate' : ''}</span>
            {resource.rejectionNote && <small>{resource.rejectionNote}</small>}
            {resource.duplicateFlag && snapshot.isAdmin && <small className="jt-resource-warning">Possible duplicate — review before approval.</small>}
          </div>
          <div className="jt-resource-actions">
            {snapshot.isAdmin && resource.reviewUrl && <a href={resource.reviewUrl} target="_blank" rel="noopener noreferrer">Review private file</a>}
            {resource.sourceUrl && (resource.status === 'APPROVED' || snapshot.isAdmin) && <PreviewLinks title={resource.title} url={resource.sourceUrl} onPreview={setPreview} />}
            {snapshot.isAdmin && resource.status === 'PENDING' && <><button type="button" disabled={busy} onClick={() => void run(() => moderate(resource.id, 'APPROVE'))}>Approve</button><button type="button" disabled={busy} onClick={() => void run(() => moderate(resource.id, 'REJECT'))}>Reject</button></>}
            {snapshot.isAdmin && <><button type="button" disabled={busy} onClick={() => void run(() => editTitle(resource))}>Edit title</button><button type="button" disabled={busy} onClick={() => void run(() => deleteResource(resource))}>Delete</button></>}
            {!snapshot.isAdmin && resource.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => void run(() => deleteResource(resource))}>Delete</button>}
            {!snapshot.isAdmin && resource.status === 'APPROVED' && <button type="button" aria-pressed={saved.includes(resource.id)} onClick={() => toggleSaved(resource.id)}>{saved.includes(resource.id) ? 'Saved' : 'Save'}</button>}
            {!snapshot.isAdmin && resource.status === 'APPROVED' && <button type="button" onClick={() => { setReportingId(resource.id); setReportReason(''); }}>Report</button>}
          </div>
          {reportingId === resource.id && <div className="jt-resource-report-form"><label>Why are you reporting this resource?<textarea value={reportReason} onChange={event => setReportReason(event.target.value)} maxLength={300} placeholder="Incorrect content, duplicate, inappropriate link…" /></label><button type="button" disabled={busy || reportReason.trim().length < 3} onClick={() => void run(() => reportResource(resource.id))}>Send report</button><button type="button" onClick={() => setReportingId('')}>Cancel</button></div>}
          {snapshot.isAdmin && resource.reports?.map(report => <div className="jt-resource-report" key={report.id}><span>Report by {report.reporter?.name || 'Student'}: {report.reason}</span><button type="button" disabled={busy} onClick={() => void run(() => resolveReport(resource.id, report.id))}>Mark reviewed</button></div>)}
        </div>)}</div>
      </article>)}</div>}
    <Pagination page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} label="Resource pages" />
    {snapshot.pagination?.hasMore && <div className="jt-resource-load-more">
      <button type="button" onClick={() => void loadMore()} disabled={loadingMore}>
        {loadingMore ? 'Loading more…' : 'Load more resources'}
      </button>
    </div>}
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
