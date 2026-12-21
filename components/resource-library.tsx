'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type ResourceStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED';
type ResourceFile = {
  id: string;
  title: string;
  originalName: string | null;
  mimeType: string | null;
  sizeBytes: string | null;
  status: ResourceStatus;
  duplicateFlag: boolean;
  rejectionNote: string | null;
  storageKey: string | null;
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
type Snapshot = { submissions: Submission[]; isAdmin: boolean; pendingReports: number };

const BUCKET = 'academic-resources';
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED = /\.(pdf|doc|docx|ppt|pptx)$/i;
const CATEGORIES = [
  ['NOTE', 'Notes'], ['PYQ', 'Previous-year papers'], ['ASSIGNMENT', 'Assignments'],
  ['LAB', 'Lab files'], ['TUTORIAL', 'Tutorials'], ['BOOK', 'Books'],
  ['VIDEO', 'Videos'], ['CHEAT_SHEET', 'Cheat sheets'], ['OTHER', 'Other'],
];

function formatSize(value: string | null) {
  const bytes = Number(value || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown size';
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getMimeType(file: File) {
  if (file.type) return file.type;
  const extension = file.name.toLowerCase().split('.').pop();
  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf', doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}

async function fileChecksum(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function ResourceLibrary() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ submissions: [], isAdmin: false, pendingReports: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [semester, setSemester] = useState('1');
  const [subjectName, setSubjectName] = useState('');
  const [category, setCategory] = useState('NOTE');
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'REPORTS'>('PENDING');
  const [reportingId, setReportingId] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [resourceQuery, setResourceQuery] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/resources', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error === 'AUTH_REQUIRED' ? 'Sign in to access the resource library.' : data.error || 'Could not load resources.');
      setSnapshot(data as Snapshot);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load resources.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer the initial fetch so its async state updates do not run in the effect's synchronous phase.
    const initialLoad = Promise.resolve().then(() => refresh());
    return () => { void initialLoad; };
  }, [refresh]);

  const visibleSubmissions = useMemo(() => {
    const query = resourceQuery.trim().toLowerCase();
    return snapshot.submissions
      .filter(group => (semesterFilter === 'ALL' || String(group.semester) === semesterFilter)
        && (categoryFilter === 'ALL' || group.category === categoryFilter)
        && (!query || group.subjectName.toLowerCase().includes(query)
          || group.resources.some(file => (file.originalName || file.title).toLowerCase().includes(query))))
      .map(group => ({ ...group, resources: group.resources.filter(file => snapshot.isAdmin && tab === 'REPORTS' ? Boolean(file.reports?.length) : file.status === (snapshot.isAdmin ? tab : 'APPROVED')) }))
      .filter(group => group.resources.length > 0);
  }, [snapshot.submissions, snapshot.isAdmin, tab, resourceQuery, semesterFilter, categoryFilter]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(current => current === message ? '' : current), 4000);
  }

  function chooseFiles(selected: FileList | null) {
    const next = Array.from(selected || []);
    const invalid = next.find(file => !ACCEPTED.test(file.name) || file.size > MAX_FILE_BYTES || file.size === 0);
    if (invalid) {
      setError(`${invalid.name}: choose a non-empty PDF, DOC, DOCX, PPT or PPTX file up to 20 MB.`);
      setFiles([]);
      return;
    }
    setError('');
    setFiles(next);
  }

  async function submitFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length || !subjectName.trim()) return;
    setUploading(true);
    setError('');
    const uploadedKeys: string[] = [];
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Sign in before uploading files.');

      const metadata = [];
      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-180);
        const storageKey = `${auth.user.id}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storageKey, file, {
          contentType: getMimeType(file),
          upsert: false,
        });
        if (uploadError) throw new Error(uploadError.message);
        uploadedKeys.push(storageKey);
        metadata.push({
          storageKey,
          originalName: file.name,
          mimeType: getMimeType(file),
          sizeBytes: file.size,
          checksum: await fileChecksum(file),
        });
      }

      const response = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ semester: Number(semester), subjectName: subjectName.trim(), category, files: metadata }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Submission failed.');
      setFiles([]);
      setSubjectName('');
      if (fileInput.current) fileInput.current.value = '';
      showNotice('Files submitted. They will appear after admin approval.');
      await refresh();
    } catch (caught) {
      if (uploadedKeys.length) {
        try { await createClient().storage.from(BUCKET).remove(uploadedKeys); } catch { /* orphan cleanup can be retried by an admin */ }
      }
      setError(caught instanceof Error ? caught.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function openFile(file: ResourceFile, download = false) {
    if (!file.storageKey) return;
    const { data, error: signedError } = await createClient().storage.from(BUCKET).createSignedUrl(file.storageKey, 90, download ? { download: file.originalName || true } : {});
    if (signedError || !data?.signedUrl) {
      setError(signedError?.message || 'Could not open this file.');
      return;
    }
    if (download || file.mimeType !== 'application/pdf') window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    else setPreview({ url: data.signedUrl, name: file.originalName || file.title });
  }

  async function moderate(fileId: string, action: 'APPROVE' | 'REJECT' | 'REMOVE') {
    const rejectionNote = action === 'REJECT' ? window.prompt('Reason for rejection (optional):') || '' : '';
    const response = await fetch(`/api/resources/${encodeURIComponent(fileId)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, rejectionNote }),
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || 'Admin action failed.'); return; }
    showNotice(action === 'APPROVE' ? 'Resource approved.' : action === 'REJECT' ? 'Resource rejected.' : 'Resource removed.');
    await refresh();
  }

  async function editTitle(file: ResourceFile) {
    const title = window.prompt('Edit resource title:', file.title)?.trim();
    if (!title || title === file.title) return;
    const response = await fetch(`/api/resources/${encodeURIComponent(file.id)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_TITLE', title }),
    });
    if (!response.ok) { setError('Could not update resource title.'); return; }
    showNotice('Resource title updated.');
    await refresh();
  }

  async function deleteResource(file: ResourceFile) {
    if (!window.confirm('Permanently delete this resource and its uploaded file?')) return;
    const response = await fetch(`/api/resources/${encodeURIComponent(file.id)}`, { method: 'DELETE' });
    if (!response.ok) { setError('Could not delete resource.'); return; }
    showNotice('Resource deleted.');
    await refresh();
  }

  async function deletePending(file: ResourceFile) {
    if (!file.storageKey || !window.confirm('Delete this pending file?')) return;
    const supabase = createClient();
    const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.storageKey]);
    if (storageError) { setError(storageError.message); return; }
    const response = await fetch(`/api/resources/${encodeURIComponent(file.id)}`, { method: 'DELETE' });
    if (!response.ok) { setError('Could not delete this pending submission.'); return; }
    showNotice('Pending file deleted.');
    await refresh();
  }

  async function reportResource(fileId: string) {
    const response = await fetch(`/api/resources/${encodeURIComponent(fileId)}/report`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reportReason }),
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || 'Report failed.'); return; }
    setReportingId('');
    setReportReason('');
    showNotice('Report sent to admins.');
    await refresh();
  }

  async function resolveReport(fileId: string, reportId: string) {
    const response = await fetch(`/api/resources/${encodeURIComponent(fileId)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RESOLVE_REPORT', reportId }),
    });
    if (!response.ok) { setError('Could not resolve report.'); return; }
    showNotice('Report marked as reviewed.');
    await refresh();
  }

  if (error === 'Sign in to access the resource library.') {
    return <section className="jt-source-panel"><h2>Sign in to access Study Vault</h2><p>Sign in to browse, submit and report academic resources.</p><Link className="jt-primary jt-link-button" href="/sign-in">Sign in</Link></section>;
  }

  return <section className="jt-resource-library" aria-labelledby="resource-library-title">
    <div className="jt-source-heading">
      <div><span className="jt-kicker">COMMUNITY STUDY VAULT</span><h2 id="resource-library-title">Academic resources</h2></div>
      <p>Upload useful material for your classmates. Every file is checked by an admin before students can access it.</p>
    </div>

    <form className="jt-card jt-resource-upload" onSubmit={submitFiles}>
      <h3>Submit resources</h3>
      <div className="jt-resource-form-grid">
        <label>Semester<select value={semester} onChange={event => setSemester(event.target.value)}>{Array.from({ length: 8 }, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}</select></label>
        <label>Subject<input value={subjectName} onChange={event => setSubjectName(event.target.value)} maxLength={100} placeholder="e.g. Engineering Mathematics" required /></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <label className="jt-resource-file-label">Files (multiple allowed)
        <input ref={fileInput} type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx" onChange={event => chooseFiles(event.target.files)} />
      </label>
      {files.length > 0 && <p className="jt-resource-file-summary">{files.length} file(s) selected · up to 20 MB each</p>}
      <button className="jt-primary" type="submit" disabled={uploading || files.length === 0 || !subjectName.trim()}>{uploading ? 'Uploading…' : 'Submit for approval'}</button>
    </form>

    <div className="jt-resource-filters">
      <input aria-label="Search resources" value={resourceQuery} onChange={event => setResourceQuery(event.target.value)} placeholder="Search subject or file name" />
      <select aria-label="Filter by semester" value={semesterFilter} onChange={event => setSemesterFilter(event.target.value)}><option value="ALL">All semesters</option>{Array.from({ length: 8 }, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}</select>
      <select aria-label="Filter by category" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="ALL">All categories</option>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    </div>
    {snapshot.isAdmin && <div className="jt-resource-admin">
      <div className="jt-resource-tabs" role="tablist" aria-label="Admin resource filters">
        {(['PENDING', 'APPROVED', 'REJECTED', 'REPORTS'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>{value === 'REPORTS' ? `Reports (${snapshot.pendingReports})` : value === 'PENDING' ? `Pending (${snapshot.submissions.reduce((count, group) => count + group.resources.filter(file => file.status === 'PENDING').length, 0)})` : value[0] + value.slice(1).toLowerCase()}</button>)}
      </div>
    </div>}

    {preview && <div className="jt-resource-preview-backdrop" role="presentation" onClick={() => setPreview(null)}><section className="jt-resource-preview" role="dialog" aria-modal="true" aria-label={`Preview ${preview.name}`} onClick={event => event.stopPropagation()}><div className="jt-resource-preview-head"><strong>{preview.name}</strong><button type="button" onClick={() => setPreview(null)}>Close</button></div><iframe title={`Preview ${preview.name}`} src={preview.url} /></section></div>}
    {notice && <p className="jt-resource-notice" role="status">{notice}</p>}
    {error && <p className="jt-resource-error" role="alert">{error}</p>}
    {loading ? <p className="jt-lead">Loading resources…</p> : visibleSubmissions.length === 0
      ? <div className="jt-card"><h3>{snapshot.isAdmin ? 'Nothing in this section yet' : 'No approved resources yet'}</h3><p>{snapshot.isAdmin ? 'New student submissions will appear here for review.' : 'Be the first to contribute useful study material.'}</p></div>
      : <div className="jt-resource-submissions">{visibleSubmissions.map(group => <article className="jt-card jt-resource-submission" key={group.id}>
        <div className="jt-resource-group-head">
          <div><span className="jt-kicker">SEMESTER {group.semester} · {group.category.replace('_', ' ')}</span><h3>{group.subjectName}</h3></div>
          <span className="jt-pill">Uploaded by {group.uploader.name || 'JIIT Student'}</span>
        </div>
        <div className="jt-resource-file-list">{group.resources.map(file => <div className="jt-resource-file" key={file.id}>
          <div className="jt-resource-file-info">
            <strong>{file.originalName || file.title}</strong>
            <span>{formatSize(file.sizeBytes)} · {file.status.toLowerCase()}{file.duplicateFlag ? ' · possible duplicate' : ''}</span>
            {file.rejectionNote && <small>{file.rejectionNote}</small>}
            {file.duplicateFlag && snapshot.isAdmin && <small className="jt-resource-warning">Duplicate checksum detected — review before approval.</small>}
          </div>
          <div className="jt-resource-actions">
            {file.status === 'APPROVED' && <><button type="button" onClick={() => void openFile(file)}>View</button><button type="button" onClick={() => void openFile(file, true)}>Download</button></>}
            {snapshot.isAdmin && file.status === 'PENDING' && <><button type="button" onClick={() => void moderate(file.id, 'APPROVE')}>Approve</button><button type="button" onClick={() => void moderate(file.id, 'REJECT')}>Reject</button></>}
            {snapshot.isAdmin && <><button type="button" onClick={() => void editTitle(file)}>Edit title</button><button type="button" onClick={() => void deleteResource(file)}>Delete</button></>}
            {!snapshot.isAdmin && file.status === 'PENDING' && <button type="button" onClick={() => void deletePending(file)}>Delete</button>}
            {!snapshot.isAdmin && file.status === 'APPROVED' && <button type="button" onClick={() => { setReportingId(file.id); setReportReason(''); }}>Report</button>}
          </div>
          {reportingId === file.id && <div className="jt-resource-report-form"><label>Why are you reporting this file?<textarea value={reportReason} onChange={event => setReportReason(event.target.value)} maxLength={300} placeholder="Incorrect content, duplicate, inappropriate file…" /></label><button type="button" disabled={reportReason.trim().length < 3} onClick={() => void reportResource(file.id)}>Send report</button><button type="button" onClick={() => setReportingId('')}>Cancel</button></div>}
          {snapshot.isAdmin && file.reports?.map(report => <div className="jt-resource-report" key={report.id}><span>Report by {report.reporter?.name || 'Student'}: {report.reason}</span><button type="button" onClick={() => void resolveReport(file.id, report.id)}>Mark reviewed</button></div>)}
        </div>)}</div>
      </article>)}</div>}
  </section>;
}
