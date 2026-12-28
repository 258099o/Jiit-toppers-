'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, ExternalLink, Eye, FolderOpen, Search, Upload, UserRound } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { toDrivePreviewUrl } from '@/lib/drive-preview.mjs';
import { BRANCHES, BRANCH_CODES } from '@/lib/study/branches.mjs';
import { KIND_LABEL, LINK_KINDS, SEMESTERS, STUDY_CATALOG, subjectsFor, type LinkKind } from '@/lib/study/catalog.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import type { CatalogueEntry } from '@/lib/resources/catalogue.mjs';

const VAULT_BRANCH_KEY = 'jiit-toppers:vault-branch:v1';
const isBranchChoice = (v: unknown): v is string => v === 'ALL' || (typeof v === 'string' && (BRANCH_CODES as readonly string[]).includes(v));

type Upload = {
  id: string;
  semester: number;
  subjectName: string;
  category: LinkKind | 'VIDEO';
  createdAt: string;
  uploader: { name: string | null };
  resources: Array<{ id: string; title: string; status: string; sourceUrl: string | null }>;
};
type Contributor = { name: string; approved: number; you: boolean };
type State =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'error' }
  | { status: 'ok'; uploads: Upload[]; contributors: Contributor[]; myApproved: number };

const kindLabel = (kind: string) => KIND_LABEL[kind as LinkKind] ?? 'Other';

/**
 * Public Study Vault by branch and semester: pick a branch & semester, search
 * or open any subject, filter by folder category (Notes, Tutorials, PYQs, etc.),
 * and preview directly or open in Google Drive without signing in.
 */
export function SemesterBrowser({ initialSemester = 1, mySemester = null, branch = null }: { initialSemester?: number; mySemester?: number | null; branch?: { code: string; short: string } | null }) {
  const [semester, setSemester] = useState(SEMESTERS.includes(initialSemester) ? initialSemester : 1);
  const [savedBranch, setSavedBranch] = useLocalStorageState<string>(VAULT_BRANCH_KEY, branch?.code ?? 'ALL', isBranchChoice);
  const branchFilter = savedBranch === 'ALL' ? null : savedBranch;
  const [subjectQuery, setSubjectQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'ALL' | LinkKind>('ALL');
  const [preview, setPreview] = useState<{ title: string; src: string; href: string } | null>(null);
  const [published, setPublished] = useState<Upload[]>([]);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/resources/catalogue', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const data: { resources: CatalogueEntry[] } = await response.json();
        if (!controller.signal.aborted && Array.isArray(data.resources)) {
          setPublished(data.resources.map(item => ({
            id: 'catalogue:' + item.id, semester: item.semester, subjectName: item.subject,
            category: item.category as LinkKind, createdAt: '', uploader: { name: item.uploaderName },
            resources: [{ id: 'catalogue:' + item.id, title: item.title, status: 'APPROVED', sourceUrl: item.driveUrl }],
          })));
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/resources', { cache: 'no-store' })
      .then(async r => {
        if (r.status === 401 || r.status === 403) return { guest: true as const };
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data: { guest?: true; submissions?: Upload[]; contributors?: Contributor[]; myApproved?: number }) => {
        if (!alive) return;
        if (data.guest) {
          setState({ status: 'guest' });
          return;
        }
        const uploads = (data.submissions ?? [])
          .map(s => ({ ...s, resources: s.resources.filter(r => r.status === 'APPROVED' && r.sourceUrl) }))
          .filter(s => s.resources.length > 0);
        setState({ status: 'ok', uploads, contributors: data.contributors ?? [], myApproved: data.myApproved ?? 0 });
      })
      .catch(() => alive && setState({ status: 'error' }));
    return () => { alive = false; };
  }, []);

  const uploads = useMemo(
    () => [
      ...published,
      ...(state.status === 'ok'
        ? state.uploads.filter(group => !group.resources.every(resource => published.some(item => item.resources[0].sourceUrl === resource.sourceUrl)))
        : []),
    ],
    [state, published],
  );

  const availableBranches = useMemo(() => {
    const used = new Set(STUDY_CATALOG.flatMap(s => s.branches ?? []));
    return BRANCHES.filter(b => used.has(b.code));
  }, []);

  const subjects = useMemo(() => subjectsFor(semester, uploads, undefined, branchFilter), [semester, uploads, branchFilter]);
  const counts = useMemo(() => new Map(SEMESTERS.map(s => [s, subjectsFor(s, uploads, undefined, branchFilter).length])), [uploads, branchFilter]);

  const filteredSubjects = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(s => s.name.toLowerCase().includes(q) || (s.code ?? '').toLowerCase().includes(q));
  }, [subjects, subjectQuery]);

  const current = subjects.find(s => s.key === open) ?? null;

  const currentCategoryCounts = useMemo(() => {
    const map = new Map<LinkKind, number>();
    if (!current) return map;
    for (const l of current.links) map.set(l.kind, (map.get(l.kind) ?? 0) + 1);
    return map;
  }, [current]);

  const visibleLinks = useMemo(() => {
    if (!current) return [];
    if (kindFilter === 'ALL') return current.links;
    return current.links.filter(l => l.kind === kindFilter);
  }, [current, kindFilter]);

  const pick = (s: number) => {
    setSemester(s);
    setOpen(null);
    setKindFilter('ALL');
    const url = new URL(window.location.href);
    url.searchParams.set('sem', String(s));
    window.history.replaceState(null, '', url);
  };

  return (
    <div className="study-layout">
      <div className="stack">
        <nav className="chip-group" aria-label="Branch">
          <button type="button" className="chip" aria-pressed={savedBranch === 'ALL'} onClick={() => { setSavedBranch('ALL'); setOpen(null); }}>
            All branches
          </button>
          {availableBranches.map(b => (
            <button key={b.code} type="button" className="chip" aria-pressed={savedBranch === b.code} onClick={() => { setSavedBranch(b.code); setOpen(null); }}>
              {b.short}
            </button>
          ))}
        </nav>

        <nav className="chip-group" aria-label="Semester">
          {SEMESTERS.map(s => (
            <button key={s} type="button" className="chip" aria-pressed={s === semester} onClick={() => pick(s)}>
              Sem {s}{s === mySemester ? ' (yours)' : ''}
              {counts.get(s) ? <span className="chip-count">{counts.get(s)}</span> : null}
            </button>
          ))}
        </nav>

        <label className="field">
          <span className="sr-only">Search subjects in Semester {semester}</span>
          <div style={{ position: 'relative' }}>
            <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', pointerEvents: 'none' }} />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 38 }}
              placeholder={`Search Semester ${semester} subjects or codes (e.g. Data Structures, Physics)…`}
              value={subjectQuery}
              onChange={e => setSubjectQuery(e.target.value)}
            />
          </div>
        </label>

        {filteredSubjects.length === 0 ? (
          <div className="card stack stack-sm study-empty">
            <span className="icon-tile"><FolderOpen size={18} aria-hidden="true" /></span>
            <strong>No subjects matched for Semester {semester}</strong>
            <p className="small muted">Switch semester/branch above, clear the search box, or contribute verified materials for this semester.</p>
            <Link className="btn btn-brand btn-sm" href="/vault?tab=submit"><Upload size={14} aria-hidden="true" /> Share material for Semester {semester}</Link>
          </div>
        ) : (
          <ul className="study-subjects" aria-label={`Semester ${semester} subjects`}>
            {filteredSubjects.map(s => {
              const files = s.links.length + s.uploads.reduce((n, u) => n + u.resources.length, 0);
              const selected = s.key === open;
              return (
                <li key={s.key}>
                  <button type="button" className="card study-subject" aria-expanded={selected} aria-controls="study-subject-panel" onClick={() => { setOpen(selected ? null : s.key); setKindFilter('ALL'); }}>
                    <span className="icon-tile"><BookOpen size={16} aria-hidden="true" /></span>
                    <span className="stack stack-xs" style={{ textAlign: 'left', minWidth: 0 }}>
                      <strong>{s.name}</strong>
                      <span className="tiny muted">
                        {[s.code, s.branches.length > 0 && s.branches.length <= 4 ? s.branches.join(', ') : s.branches.length > 4 ? `${s.branches.length} branches` : null].filter(Boolean).join(' · ') || 'Added by students'}
                      </span>
                      <span className="tiny strong">{files} {files === 1 ? 'file' : 'files'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {current && (
          <section id="study-subject-panel" className="card stack" aria-label={current.name}>
            <div className="row-between" style={{ gap: 10, flexWrap: 'wrap' }}>
              <div className="stack stack-xs">
                <h3 className="h4" style={{ margin: 0 }}>{current.name}</h3>
                <span className="tiny muted">Semester {semester} · {current.links.length} curated files{current.branches.length ? ` · ${current.branches.join(', ')}` : ''}</span>
              </div>
              <Link className="btn btn-soft btn-sm" href="/vault?tab=submit"><Upload size={14} aria-hidden="true" /> Share for this subject</Link>
            </div>

            {current.links.length > 0 && (
              <>
                <div className="chip-group" role="group" aria-label="Material categories">
                  <button type="button" className="chip" aria-pressed={kindFilter === 'ALL'} onClick={() => setKindFilter('ALL')}>
                    All <span className="chip-count">{current.links.length}</span>
                  </button>
                  {LINK_KINDS.filter(k => currentCategoryCounts.has(k)).map(k => (
                    <button key={k} type="button" className="chip" aria-pressed={kindFilter === k} onClick={() => setKindFilter(k)}>
                      {kindLabel(k)} <span className="chip-count">{currentCategoryCounts.get(k)}</span>
                    </button>
                  ))}
                </div>

                <ul className="list">
                  {visibleLinks.map(link => {
                    const embedSrc = toDrivePreviewUrl(link.url);
                    return (
                      <li key={link.url} className="list-item">
                        <div className="list-item-body">
                          <span className="strong">{link.title}</span>
                          <span className="tiny muted">{kindLabel(link.kind)}{link.credit ? ` · made by ${link.credit}` : ''}</span>
                        </div>
                        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                          {embedSrc && (
                            <button type="button" className="btn btn-soft btn-xs" onClick={() => setPreview({ title: link.title, src: embedSrc, href: link.url })}>
                              <Eye size={13} aria-hidden="true" /> Preview
                            </button>
                          )}
                          <a href={link.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-xs">
                            Open <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {current.uploads.length > 0 && (
              <div className="stack stack-sm">
                <h4 className="small strong" style={{ margin: 0 }}>Shared by students</h4>
                <ul className="list">
                  {current.uploads.flatMap(u =>
                    u.resources.map(r => (
                      <li key={r.id} className="list-item">
                        <div className="list-item-body">
                          <a href={r.sourceUrl ?? '#'} target="_blank" rel="noreferrer" className="strong">{r.title} <ExternalLink size={12} aria-hidden="true" /></a>
                          <span className="tiny muted">
                            {kindLabel(u.category)} · <UserRound size={11} aria-hidden="true" /> Shared by {u.uploader.name || 'a JIIT student'}
                          </span>
                        </div>
                      </li>
                    )),
                  )}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>

      <aside className="card stack stack-sm study-credit" aria-label="Vault overview & contributors">
        <div className="row" style={{ gap: 8 }}><Award size={16} aria-hidden="true" /><strong>Vault Overview</strong></div>
        <p className="small muted">
          Includes <strong>{STUDY_CATALOG.length}</strong> subjects and{' '}
          <strong>{STUDY_CATALOG.reduce((sum, s) => sum + (s.links?.length ?? 0), 0).toLocaleString()}</strong> curated notes, lectures, tutorials, labs, and PYQs across all JIIT branches.
        </p>
        {state.status === 'ok' && state.contributors.length > 0 ? (
          <ol className="study-contributors">
            {state.contributors.map((c, i) => (
              <li key={`${c.name}-${i}`} className={c.you ? 'is-you' : undefined}>
                <span>{c.name}{c.you ? ' (you)' : ''}</span>
                <span className="tiny muted">{c.approved} {c.approved === 1 ? 'file' : 'files'}</span>
              </li>
            ))}
          </ol>
        ) : null}
        {state.status === 'ok' && (
          <p className="small">You have shared <strong>{state.myApproved}</strong> approved {state.myApproved === 1 ? 'file' : 'files'}.</p>
        )}
        <p className="tiny muted">
          All materials open directly via verified Google Drive links without sign-in. Want to contribute more notes? <Link href="/vault?tab=submit">Share a resource</Link>.
        </p>
      </aside>

      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title ?? 'Preview'} size="lg" footer={preview ? <a className="btn btn-primary" href={preview.href} target="_blank" rel="noopener noreferrer">Open in Google Drive</a> : null}>
        {preview && <iframe className="drive-frame" src={preview.src} title={'Preview of ' + preview.title} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" referrerPolicy="no-referrer" />}
      </Dialog>
    </div>
  );
}
