'use client';

import Link from 'next/link';
import { BookOpen, SearchX, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EmptyState, Skeleton } from '@/components/ui/display';
import { Button, Pagination, SearchInput } from '@/components/ui/interactive';
import { messageFor, request } from '@/lib/client/request';
import { BRANCHES } from '@/lib/study/branches.mjs';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { EXAM_LABEL, VAULT_EXAMS, VAULT_KINDS, VAULT_KIND_LABEL } from '@/lib/vault/classify.mjs';
import type { VaultItem, VaultResult } from '@/lib/vault/query.mjs';
import { VaultFileList } from './file-list';
import { useRecentFiles, useSavedFiles } from './use-vault';

type Response = VaultResult & { suggested: VaultItem[]; voted: string[]; complete: boolean; libraryTotal: number };
type Filters = { kind: string; semester: string; branch: string; campus: string; year: string; exam: string; sort: string };
type View = 'all' | 'saved' | 'recent';

const SORT_LABEL = { newest: 'Newest first', helpful: 'Most helpful', year: 'Latest year', name: 'Name A to Z' };

/** Every study file in one place: search, filter, sort, and get back to saved or recent files. */
export function LibraryExplorer({ initialQuery = '', kind, mySemester = null, initialView = 'all' }: { initialQuery?: string; /** Locks the list to one kind of file, e.g. past papers. */ kind?: 'PYQ'; mySemester?: number | null; initialView?: View }) {
  const blank: Filters = { kind: kind ?? '', semester: '', branch: '', campus: '', year: '', exam: '', sort: kind === 'PYQ' ? 'year' : '' };
  const [query, setQuery] = useState(initialQuery);
  const search = useDebouncedValue(query, 250).trim();
  const [filters, setFilters] = useState<Filters>(blank);
  const [view, setView] = useState<View>(initialView);
  const [paging, setPaging] = useState({ page: 1, key: '' });
  const [retry, setRetry] = useState(0);
  // Year and semester are how papers are looked for, so they start open.
  const [more, setMore] = useState(kind === 'PYQ');
  const [answer, setAnswer] = useState<{ key: string; data?: Response; error?: string }>({ key: '' });
  const topRef = useRef<HTMLDivElement | null>(null);
  const { savedIds } = useSavedFiles();
  const { recentIds, clear } = useRecentFiles();
  // Opening a file adds to the recent list; the suggestions should not reshuffle under the reader's cursor.
  const [openedAtStart, setOpenedAtStart] = useState<string[] | null>(null);
  if (openedAtStart === null && recentIds.length > 0) setOpenedAtStart(recentIds);

  const filtered = Boolean(search) || (Object.keys(blank) as (keyof Filters)[]).some(name => name !== 'sort' && filters[name] !== blank[name]);
  const ids = view === 'saved' ? savedIds.slice(0, 100) : view === 'recent' ? recentIds : null;
  const listKey = JSON.stringify([search, filters, view]);
  const page = paging.key === listKey ? paging.page : 1;

  const params = new URLSearchParams();
  if (search) params.set('q', search);
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);
  if (ids) params.set('ids', ids.join(','));
  if (page > 1) params.set('page', String(page));
  if (view === 'all' && !filtered && !kind && page === 1) {
    params.set('suggest', '1');
    if (openedAtStart?.length) params.set('opened', openedAtStart.slice(0, 20).join(','));
  }
  const url = `/api/vault?${params}`;
  const nothingKept = ids?.length === 0;
  const key = `${retry}|${url}`;

  useEffect(() => {
    if (nothingKept) return;
    const controller = new AbortController();
    void request<Response>(url, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setAnswer(prev => (result.ok ? { key, data: result.data } : { key, data: prev.data, error: messageFor(result) }));
    });
    return () => controller.abort();
  }, [url, key, nothingKept]);

  const { data, error } = answer;
  const loading = !nothingKept && answer.key !== key;
  const set = (name: keyof Filters, value: string) => setFilters(prev => ({ ...prev, [name]: value }));
  const reset = () => { setQuery(''); setFilters(blank); };
  const facets = data?.facets;
  const has = (group: 'semester' | 'branch' | 'campus' | 'year') => Object.keys(facets?.[group] ?? {}).length > 0 || filters[group] !== '';
  const count = (group: 'semester' | 'branch' | 'campus' | 'year' | 'kind', value: string | number) => facets?.[group][value];
  const option = (text: string, amount: number | undefined) => (amount ? `${text} (${amount})` : text);
  const empty = data?.libraryTotal === 0;
  const narrowed = (['semester', 'branch', 'campus', 'year'] as const).filter(name => filters[name] !== '').length;

  return (
    <div className="stack vault-library" aria-busy={loading} ref={topRef}>
      <div className="chip-group" role="group" aria-label="Which files">
        <button type="button" className="chip" aria-pressed={view === 'all'} onClick={() => setView('all')}>{kind === 'PYQ' ? 'All papers' : 'All files'}</button>
        <button type="button" className="chip" aria-pressed={view === 'saved'} onClick={() => setView('saved')}>Saved{savedIds.length > 0 && <span className="chip-count">{savedIds.length}</span>}</button>
        <button type="button" className="chip" aria-pressed={view === 'recent'} onClick={() => setView('recent')}>Recently opened</button>
        {view === 'recent' && recentIds.length > 0 && <Button variant="ghost" size="sm" onClick={clear}>Clear history</Button>}
      </div>

      {!nothingKept && !empty && (
        <div className="filters vault-filters">
          <SearchInput value={query} onChange={setQuery} label="Search the library" placeholder={kind === 'PYQ' ? 'Subject, code or exam, like DBMS T2' : 'Subject, code or topic, like OS notes'} />
              {!kind && (
                <select className="select select-sm" aria-label="Type" value={filters.kind} onChange={event => set('kind', event.target.value)}>
                  <option value="">Every type</option>
                  {VAULT_KINDS.filter(value => count('kind', value) || filters.kind === value).map(value => <option key={value} value={value}>{option(VAULT_KIND_LABEL[value], count('kind', value))}</option>)}
                </select>
              )}
              {more && has('semester') && (
                <select className="select select-sm" aria-label="Semester" value={filters.semester} onChange={event => set('semester', event.target.value)}>
                  <option value="">Every semester</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(value => <option key={value} value={value}>{option(`Semester ${value}${value === mySemester ? ' (yours)' : ''}`, count('semester', value))}</option>)}
                </select>
              )}
              {more && has('branch') && (
                <select className="select select-sm" aria-label="Branch" value={filters.branch} onChange={event => set('branch', event.target.value)}>
                  <option value="">Every branch</option>
                  {BRANCHES.map(branch => <option key={branch.code} value={branch.code}>{option(branch.short, count('branch', branch.code))}</option>)}
                </select>
              )}
              {more && has('campus') && (
                <select className="select select-sm" aria-label="Campus" value={filters.campus} onChange={event => set('campus', event.target.value)}>
                  <option value="">Both campuses</option>
                  {['62', '128'].map(value => <option key={value} value={value}>{option(`Sector ${value}`, count('campus', value))}</option>)}
                </select>
              )}
              {more && has('year') && (
                <select className="select select-sm" aria-label="Year" value={filters.year} onChange={event => set('year', event.target.value)}>
                  <option value="">Every year</option>
                  {[...new Set([...Object.keys(facets?.year ?? {}), ...(filters.year ? [filters.year] : [])])].sort((a, b) => Number(b) - Number(a)).map(value => <option key={value} value={value}>{option(value, count('year', value))}</option>)}
                </select>
              )}
              <Button variant="ghost" size="sm" aria-expanded={more} onClick={() => setMore(value => !value)}><SlidersHorizontal size={15} aria-hidden="true" /> {more ? 'Fewer filters' : `More filters${narrowed ? ` (${narrowed} on)` : ''}`}</Button>
              {more && <select className="select select-sm" aria-label="Sort by" value={filters.sort} onChange={event => set('sort', event.target.value)}>
                <option value="">{search ? 'Best match' : view === 'all' ? 'Newest first' : 'Latest first'}</option>
                {Object.entries(SORT_LABEL).filter(([value]) => value !== 'newest' || search || view !== 'all').map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>}
        </div>
      )}

      {kind === 'PYQ' && !nothingKept && !empty && facets && VAULT_EXAMS.some(exam => facets.exam[exam]) && (
        <div className="chip-group" role="group" aria-label="Which exam">
          <button type="button" className="chip" aria-pressed={filters.exam === ''} onClick={() => set('exam', '')}>Every exam</button>
          {VAULT_EXAMS.filter(exam => facets.exam[exam] || filters.exam === exam).map(exam => (
            <button key={exam} type="button" className="chip" aria-pressed={filters.exam === exam} onClick={() => set('exam', exam)}>{EXAM_LABEL[exam]}<span className="chip-count">{facets.exam[exam] ?? 0}</span></button>
          ))}
        </div>
      )}

      {data && !data.complete && !nothingKept && (
        <div className="notice notice-warning" role="status"><div><strong>Part of the library could not be loaded.</strong><p className="small">Some files may be missing for a moment.</p></div></div>
      )}

      {data && data.suggested.length > 0 && view === 'all' && !filtered && page === 1 && (
        <section className="card stack stack-sm" aria-labelledby="vault-suggested">
          <h2 className="h4" id="vault-suggested">Suggested for you</h2>
          <VaultFileList items={data.suggested} voted={data.voted} label="Suggested files" />
        </section>
      )}

      {view === 'all' && search && facets && facets.subjects.length > 0 && (
        <nav className="chip-group" aria-label="Matching subjects">
          {facets.subjects.slice(0, 6).map(subject => (
            <Link key={subject.slug} className="chip" href={`/vault/subject/${subject.slug}`}><BookOpen size={14} aria-hidden="true" /> {subject.name}<span className="chip-count">{subject.count}</span></Link>
          ))}
        </nav>
      )}

      {nothingKept ? (
        <EmptyState icon={BookOpen} title={view === 'saved' ? 'Nothing saved yet' : 'Nothing opened yet'} description={view === 'saved' ? 'Use the bookmark on any file to keep it here, on all your devices.' : 'Files you open will be listed here so you can get back to them.'}>
          <Button onClick={() => setView('all')}>See all files</Button>
        </EmptyState>
      ) : error && !data ? (
        <div className="notice notice-danger" role="alert"><div><strong>The library could not be loaded.</strong><p className="small">{error}</p><Button size="sm" onClick={() => setRetry(value => value + 1)}>Try again</Button></div></div>
      ) : !data ? (
        <div className="card stack" role="status"><span className="sr-only">Loading files</span>{[0, 1, 2, 3, 4].map(row => <Skeleton key={row} height={44} radius={8} />)}</div>
      ) : empty ? (
        <EmptyState icon={BookOpen} title="The library has no files yet" description="Be the first to share your notes or a past paper. You get the credit next to it.">
          <Link className="btn btn-brand" href="/vault?tab=submit">Share a resource</Link>
        </EmptyState>
      ) : (
        <section className="stack" aria-label={kind === 'PYQ' ? 'Past papers' : 'Files'}>
          {error && <div className="notice notice-danger" role="alert"><div><strong>That search did not go through.</strong><p className="small">{error}</p><Button size="sm" onClick={() => setRetry(value => value + 1)}>Try again</Button></div></div>}
          <p className="small muted on-sky" role="status" aria-live="polite">
            {loading ? 'Searching…' : `${data.total.toLocaleString('en-IN')} ${data.total === 1 ? 'file' : 'files'}`}
            {!loading && view === 'saved' && !filtered && data.total < Math.min(savedIds.length, 100) ? '. Some files you saved have since been removed.' : ''}
          </p>
          {data.items.length > 0 ? (
            <div className="card" style={{ opacity: loading ? 0.6 : 1 }}><VaultFileList items={data.items} voted={data.voted} label="Files" /></div>
          ) : (
            <EmptyState icon={SearchX} title={filtered ? 'No files match' : 'These files are no longer available'} description={filtered ? 'Try a shorter search, the subject code, or fewer filters.' : undefined}>
              {filtered && <Button onClick={reset}>Clear search and filters</Button>}
            </EmptyState>
          )}
          <Pagination page={data.page} pageCount={data.pages} label="Library pages" onChange={next => { setPaging({ page: next, key: listKey }); topRef.current?.scrollIntoView({ block: 'start' }); }} />
        </section>
      )}
    </div>
  );
}
