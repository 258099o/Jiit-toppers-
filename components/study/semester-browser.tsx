'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, ExternalLink, FolderOpen, Upload, UserRound } from 'lucide-react';
import { KIND_LABEL, SEMESTERS, subjectsFor, type LinkKind } from '@/lib/study/catalog.mjs';

import type { CatalogueEntry } from '@/lib/resources/catalogue.mjs';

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
  | { status: 'error' }
  | { status: 'ok'; uploads: Upload[]; contributors: Contributor[]; myApproved: number };

const kindLabel = (kind: string) => KIND_LABEL[kind as LinkKind] ?? 'Other';

/**
 * The Study Vault by semester: pick a semester, open a subject, and see the
 * curated links for it alongside material students have shared (approved by
 * a moderator, credited to whoever shared it).
 */
export function SemesterBrowser({ initialSemester = 1, mySemester = null, branch = null }: { initialSemester?: number; mySemester?: number | null; branch?: { code: string; short: string } | null }) {
  const [semester, setSemester] = useState(SEMESTERS.includes(initialSemester) ? initialSemester : 1);
  const [onlyMine, setOnlyMine] = useState(Boolean(branch));
  const branchFilter = onlyMine && branch ? branch.code : null;
  const [open, setOpen] = useState<string | null>(null);
  const [published, setPublished] = useState<Upload[]>([]);
  const [publishedError, setPublishedError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/resources/catalogue', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Catalogue unavailable');
        const data: { resources: CatalogueEntry[] } = await response.json();
        if (!controller.signal.aborted) setPublished(data.resources.map(item => ({
          id: 'catalogue:' + item.id, semester: item.semester, subjectName: item.subject,
          category: item.category as LinkKind, createdAt: '', uploader: { name: item.uploaderName },
          resources: [{ id: 'catalogue:' + item.id, title: item.title, status: 'APPROVED', sourceUrl: item.driveUrl }],
        })));
      }).catch(() => { if (!controller.signal.aborted) setPublishedError(true); });
    return () => controller.abort();
  }, []);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    fetch('/api/resources', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { submissions?: Upload[]; contributors?: Contributor[]; myApproved?: number }) => {
        if (!alive) return;
        // Only approved files are listed here; your pending ones show under Browse.
        const uploads = (data.submissions ?? [])
          .map(s => ({ ...s, resources: s.resources.filter(r => r.status === 'APPROVED' && r.sourceUrl) }))
          .filter(s => s.resources.length > 0);
        setState({ status: 'ok', uploads, contributors: data.contributors ?? [], myApproved: data.myApproved ?? 0 });
      })
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, []);

  const uploads = useMemo(() => [...published, ...(state.status === 'ok' ? state.uploads.filter(group => !group.resources.every(resource => published.some(item => item.resources[0].sourceUrl === resource.sourceUrl))) : [])], [state, published]);
  const subjects = useMemo(() => subjectsFor(semester, uploads, undefined, branchFilter), [semester, uploads, branchFilter]);
  const counts = useMemo(() => new Map(SEMESTERS.map(s => [s, subjectsFor(s, uploads, undefined, branchFilter).length])), [uploads, branchFilter]);
  const current = subjects.find(s => s.key === open) ?? null;

  const pick = (s: number) => {
    setSemester(s);
    setOpen(null);
    const url = new URL(window.location.href);
    url.searchParams.set('sem', String(s));
    window.history.replaceState(null, '', url);
  };

  return (
    <div className="study-layout">
      <div className="stack">
        <nav className="chip-group" aria-label="Semester">
          {SEMESTERS.map(s => (
            <button key={s} type="button" className="chip" aria-pressed={s === semester} onClick={() => pick(s)}>
              Semester {s}{s === mySemester ? ' (yours)' : ''}
              {counts.get(s) ? <span className="chip-count">{counts.get(s)}</span> : null}
            </button>
          ))}
        </nav>

        {branch ? (
          <div className="chip-group" role="group" aria-label="Branch">
            <button type="button" className="chip" aria-pressed={onlyMine} onClick={() => setOnlyMine(true)}>{branch.short} subjects</button>
            <button type="button" className="chip" aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)}>All branches</button>
          </div>
        ) : mySemester === null ? (
          <p className="tiny muted"><Link href="/account">Add your branch and semester</Link> to open your own subjects here every time.</p>
        ) : null}

        {publishedError && <p role="alert" className="small muted">Published catalogue is temporarily unavailable.</p>}
        {state.status === 'loading' && <p className="muted small" role="status">Loading subjects…</p>}
        {state.status === 'error' && (
          <div className="notice notice-warning" role="status">
            <div>
              <strong>Shared material could not be loaded.</strong>
              <p className="small">Published catalogue materials remain available separately; community submissions will return when the library is reachable again.</p>
            </div>
          </div>
        )}

        {subjects.length === 0 && state.status !== 'loading' ? (
          <div className="card stack stack-sm study-empty">
            <span className="icon-tile"><FolderOpen size={18} aria-hidden="true" /></span>
            <strong>No subjects for Semester {semester} yet</strong>
            <p className="small muted">Subjects appear here as soon as the subject list for this semester is added, or once a moderator approves material someone has shared for it.</p>
            <Link className="btn btn-brand btn-sm" href="/vault?tab=submit"><Upload size={14} aria-hidden="true" /> Share material for Semester {semester}</Link>
          </div>
        ) : (
          <ul className="study-subjects" aria-label={`Semester ${semester} subjects`}>
            {subjects.map(s => {
              const files = s.links.length + s.uploads.reduce((n, u) => n + u.resources.length, 0);
              const selected = s.key === open;
              return (
                <li key={s.key}>
                  <button type="button" className="card study-subject" aria-expanded={selected} aria-controls="study-subject-panel" onClick={() => setOpen(selected ? null : s.key)}>
                    <span className="icon-tile"><BookOpen size={16} aria-hidden="true" /></span>
                    <span className="stack stack-xs" style={{ textAlign: 'left' }}>
                      <strong>{s.name}</strong>
                      <span className="tiny muted">
                        {[s.code, s.credits ? `${s.credits} credits` : null, s.branches.length ? s.branches.join(', ') : null].filter(Boolean).join(' · ') || 'Added by students'}
                      </span>
                      <span className="tiny">{files} {files === 1 ? 'file' : 'files'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {current && (
          <section id="study-subject-panel" className="card stack" aria-label={current.name}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 className="h4" style={{ margin: 0 }}>{current.name}</h3>
              <Link className="btn btn-soft btn-sm" href="/vault?tab=submit"><Upload size={14} aria-hidden="true" /> Share for this subject</Link>
            </div>

            {current.links.length > 0 && (
              <div className="stack stack-sm">
                <h4 className="small strong" style={{ margin: 0 }}>Curated links</h4>
                <ul className="list">
                  {current.links.map(link => (
                    <li key={link.url} className="list-item">
                      <div className="list-item-body">
                        <a href={link.url} target="_blank" rel="noreferrer" className="strong">{link.title} <ExternalLink size={12} aria-hidden="true" /></a>
                        <span className="tiny muted">{kindLabel(link.kind)}{link.credit ? ` · made by ${link.credit}` : ''}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="stack stack-sm">
              <h4 className="small strong" style={{ margin: 0 }}>Shared by students</h4>
              {current.uploads.length === 0 ? (
                <p className="small muted">Nothing shared yet. Your notes, lab files or papers could be the first, credited to you.</p>
              ) : (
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
              )}
            </div>
          </section>
        )}
      </div>

      <aside className="card stack stack-sm study-credit" aria-label="Contributors">
        <div className="row" style={{ gap: 8 }}><Award size={16} aria-hidden="true" /><strong>Top contributors</strong></div>
        {state.status === 'ok' && state.contributors.length > 0 ? (
          <ol className="study-contributors">
            {state.contributors.map((c, i) => (
              <li key={`${c.name}-${i}`} className={c.you ? 'is-you' : undefined}>
                <span>{c.name}{c.you ? ' (you)' : ''}</span>
                <span className="tiny muted">{c.approved} {c.approved === 1 ? 'file' : 'files'}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="small muted">{state.status === 'loading' ? 'Loading…' : 'No approved uploads yet. Share something useful and your name goes here.'}</p>
        )}
        {state.status === 'ok' && (
          <p className="small">You have shared <strong>{state.myApproved}</strong> approved {state.myApproved === 1 ? 'file' : 'files'}.</p>
        )}
        <p className="tiny muted">
          Credit uses the name on your <Link href="/account">profile</Link>. Links stay in your Drive; we store only the link.
        </p>
      </aside>
    </div>
  );
}
