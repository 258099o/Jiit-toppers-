'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, SearchX } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { EmptyState } from '@/components/ui/display';
import { Button, Pagination, SearchInput } from '@/components/ui/interactive';
import { EXAM_LABEL, VAULT_EXAMS } from '@/lib/vault/classify.mjs';
import { papersHref, type PaperFilters } from '@/lib/vault/papers.mjs';
import type { VaultResult } from '@/lib/vault/query.mjs';
import { VaultFileList } from './file-list';
import { useSavedFiles } from './use-vault';

const option = (text: string, amount: number | undefined) => (amount ? `${text} (${amount})` : text);

/** Past papers narrowed by subject, semester, year and exam. The address holds every choice, so a search can be shared. */
export function PaperFinder({ filters, result, voted, signedIn, mySemester }: { filters: PaperFilters; result: VaultResult; voted: string[]; signedIn: boolean; mySemester: number | null }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  const [query, setQuery] = useState(filters.q ?? '');
  const sent = useRef(filters.q ?? '');
  const topRef = useRef<HTMLDivElement | null>(null);
  const { savedIds } = useSavedFiles();
  const { facets } = result;

  const go = (next: PaperFilters) => start(() => router.replace(papersHref(next), { scroll: false }));
  // Another filter always starts from the first page, and keeps what is typed even if it was not sent yet.
  const set = (patch: PaperFilters) => {
    sent.current = query.trim();
    go({ ...filters, q: query.trim() || undefined, page: undefined, ...patch });
  };

  useEffect(() => {
    const typed = query.trim();
    if (typed === sent.current) return;
    const timer = window.setTimeout(() => {
      sent.current = typed;
      start(() => router.replace(papersHref({ ...filters, q: typed || undefined, page: undefined }), { scroll: false }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, filters, router]);

  const narrowed = Boolean(filters.q || filters.subject || filters.semester || filters.year || filters.exam);
  const reset = () => { setQuery(''); sent.current = ''; go({ sort: filters.sort }); };
  const years = [...new Set([...Object.keys(facets.year), ...(filters.year ? [String(filters.year)] : [])])].sort((a, b) => Number(b) - Number(a));
  const subjects = filters.subject && !facets.subjects.some(subject => subject.slug === filters.subject)
    ? [...facets.subjects, { slug: filters.subject, name: filters.subject.replace(/-/g, ' '), code: null, count: 0 }]
    : facets.subjects;

  return (
    <div className="stack" aria-busy={loading} ref={topRef}>
      <div className="filters vault-filters">
        <SearchInput value={query} onChange={setQuery} label="Search past papers" placeholder="Subject, code or exam, like DBMS T2" />
        <select className="select select-sm paper-subject" aria-label="Subject" value={filters.subject ?? ''} onChange={event => set({ subject: event.target.value || undefined })}>
          <option value="">Every subject</option>
          {subjects.map(subject => <option key={subject.slug} value={subject.slug}>{option(subject.name, subject.count)}</option>)}
        </select>
        <select className="select select-sm" aria-label="Semester" value={filters.semester ?? ''} onChange={event => set({ semester: Number(event.target.value) || undefined })}>
          <option value="">Every semester</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map(value => <option key={value} value={value}>{option(`Semester ${value}${value === mySemester ? ' (yours)' : ''}`, facets.semester[value])}</option>)}
        </select>
        <select className="select select-sm" aria-label="Year" value={filters.year ?? ''} onChange={event => set({ year: Number(event.target.value) || undefined })}>
          <option value="">Every year</option>
          {years.map(value => <option key={value} value={value}>{option(value, facets.year[value])}</option>)}
        </select>
        <select className="select select-sm" aria-label="Sort by" value={filters.sort ?? ''} onChange={event => set({ sort: (event.target.value || undefined) as PaperFilters['sort'] })}>
          <option value="">{filters.q ? 'Best match' : 'Latest year'}</option>
          {filters.q && <option value="year">Latest year</option>}
          <option value="helpful">Most helpful</option>
          <option value="newest">Recently added</option>
          <option value="name">Name A to Z</option>
        </select>
      </div>

      {VAULT_EXAMS.some(exam => facets.exam[exam] || filters.exam === exam) && (
        <div className="chip-group" role="group" aria-label="Which exam">
          <button type="button" className="chip" aria-pressed={!filters.exam} onClick={() => set({ exam: undefined })}>Every exam</button>
          {VAULT_EXAMS.filter(exam => facets.exam[exam] || filters.exam === exam).map(exam => (
            <button key={exam} type="button" className="chip" aria-pressed={filters.exam === exam} onClick={() => set({ exam })}>{EXAM_LABEL[exam]}<span className="chip-count">{facets.exam[exam] ?? 0}</span></button>
          ))}
          {signedIn && savedIds.length > 0 && <Link className="chip" href="/vault?tab=pyqs&view=saved"><Bookmark size={14} aria-hidden="true" /> Saved papers</Link>}
        </div>
      )}

      <div className="row-between">
        <p className="small muted on-sky" role="status" aria-live="polite">{loading ? 'Searching…' : `${result.total.toLocaleString('en-IN')} ${result.total === 1 ? 'paper' : 'papers'}`}</p>
        {narrowed && result.total > 0 && <Button variant="ghost" size="sm" onClick={reset}>Clear search and filters</Button>}
      </div>
      {result.items.length > 0 ? (
        <section className="card" aria-label="Past papers" style={{ opacity: loading ? 0.6 : 1 }}>
          <VaultFileList items={result.items} voted={voted} canVote={signedIn} label="Papers" />
        </section>
      ) : (
        <EmptyState icon={SearchX} title="No papers match" description="Try the subject code, another year, or fewer filters.">
          <Button onClick={reset}>Clear search and filters</Button>
        </EmptyState>
      )}
      <Pagination page={result.page} pageCount={result.pages} label="Past paper pages" onChange={page => { go({ ...filters, page }); topRef.current?.scrollIntoView({ block: 'start' }); }} />
    </div>
  );
}
