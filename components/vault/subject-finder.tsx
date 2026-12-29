'use client';

import './subject-card.css';
import Link from 'next/link';
import { FolderOpen, Pin, SearchX, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/display';
import { Button, SearchInput } from '@/components/ui/interactive';
import { BRANCHES, BRANCH_CODES, branchByCode } from '@/lib/study/branches.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { findSubjects, type SubjectCard as Subject } from '@/lib/vault/query.mjs';
import { SubjectCard } from './subject-card';
import { SubjectIcon } from './subject-icon';
import { useRecentSubjects, useShelf } from './use-vault';

const BRANCH_KEY = 'jiit-toppers:vault-branch:v1';
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const isBranchChoice = (value: unknown): value is string => value === 'ALL' || (typeof value === 'string' && (BRANCH_CODES as readonly string[]).includes(value));

/** Choose a branch, then a semester, then a subject. Nothing is listed until it has been asked for. */
export function SubjectFinder({ subjects, popular, initialSemester, mySemester = null, myBranch = null }: { subjects: Subject[]; popular: { slug: string; opens: number }[]; /** From the link or the student's profile; null asks for it. */ initialSemester: number | null; mySemester?: number | null; myBranch?: string | null }) {
  const [semester, setSemester] = useState(initialSemester);
  const [query, setQuery] = useState('');
  // A link that names a semester but no branch means every branch.
  const [branch, setBranch] = useLocalStorageState<string>(BRANCH_KEY, myBranch ?? (initialSemester ? 'ALL' : ''), isBranchChoice);
  const { shelf } = useShelf();
  const { recentSubjects } = useRecentSubjects();

  const bySlug = useMemo(() => new Map(subjects.map(subject => [subject.slug, subject])), [subjects]);
  const pick = (slugs: string[]) => slugs.flatMap(slug => bySlug.get(slug) ?? []);
  const inBranch = branch === 'ALL' || branch === '' ? null : branch;
  const searching = query.trim() !== '';
  const ready = searching || (branch !== '' && semester !== null);
  const shown = useMemo(() => findSubjects(subjects, { semester, branch: inBranch, q: query }), [subjects, semester, inBranch, query]);
  const counts = useMemo(() => new Map(SEMESTERS.map(value => [value, findSubjects(subjects, { semester: value, branch: inBranch }).length])), [subjects, inBranch]);

  const pinned = pick(shelf);
  const recent = pick(recentSubjects.filter(slug => !shelf.includes(slug))).slice(0, 4);
  const top = popular.flatMap(entry => { const subject = bySlug.get(entry.slug); return subject ? [{ subject, opens: entry.opens }] : []; }).slice(0, 5);
  const title = searching
    ? `${shown.length} ${shown.length === 1 ? 'subject matches' : 'subjects match'}`
    : `${inBranch ? `${branchByCode(inBranch)?.short ?? inBranch}, semester` : 'Semester'} ${semester} subjects`;

  const choose = (value: number) => {
    setSemester(value);
    const url = new URL(window.location.href);
    url.searchParams.set('sem', String(value));
    window.history.replaceState(window.history.state, '', url);
  };

  return (
    <div className="stack stack-lg">
      <section className="card stack subject-picker" aria-labelledby="picker-title">
        <h2 className="h4" id="picker-title">Find your study material</h2>
        <div className="picker-steps picker-pair">
          <label className="field">
            <span className="field-label">Branch</span>
            <select className="select" value={branch} onChange={event => setBranch(event.target.value)}>
              <option value="" disabled>Select your branch</option>
              {BRANCHES.map(entry => <option key={entry.code} value={entry.code}>{entry.short}</option>)}
              <option value="ALL">Every branch</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Semester</span>
            <select className="select" value={branch && semester ? semester : ''} disabled={!branch} onChange={event => choose(Number(event.target.value))}>
              <option value="" disabled>{branch ? 'Select your semester' : 'Select a branch first'}</option>
              {SEMESTERS.map(value => <option key={value} value={value}>{`Semester ${value}${value === mySemester && value !== semester ? ', yours' : ''}${counts.get(value) ? '' : ' (nothing yet)'}`}</option>)}
            </select>
          </label>
          <div className="field picker-search">
            <span className="field-label" aria-hidden="true">Or search</span>
            <SearchInput value={query} onChange={setQuery} label="Find a subject" placeholder="Name, code or initials" />
          </div>
        </div>
        {/* Always one row, so filling it from this device does not push the page down. */}
        <div className="shelf-row">
          <h3 className="h5" id="my-shelf">My shelf</h3>
          <nav className="chip-group" aria-labelledby="my-shelf">
            {pinned.map(subject => <Link key={subject.slug} className="chip" href={`/vault/subject/${subject.slug}`}><Pin size={14} aria-label="Pinned" /> {subject.name}</Link>)}
            {recent.map(subject => <Link key={subject.slug} className="chip" href={`/vault/subject/${subject.slug}`}><SubjectIcon name={subject.name} size={15} /> {subject.name}</Link>)}
            {pinned.length + recent.length === 0 && <span className="small muted">Pin a subject to keep it here. Ones you open show up too.</span>}
          </nav>
        </div>
      </section>

      {ready && (
        <section className="stack" aria-labelledby="subjects-title">
          <h2 className="h4 vault-heading" id="subjects-title" aria-live="polite">{title}</h2>
          {shown.length > 0 ? (
            <ul className="subject-grid">{shown.map(subject => <SubjectCard key={subject.slug} subject={subject} showSemester={searching} />)}</ul>
          ) : searching ? (
            <EmptyState icon={SearchX} title="No subject matches" description="Try fewer letters, the subject code, or its initials.">
              <Button onClick={() => setQuery('')}>Clear search</Button>
            </EmptyState>
          ) : (
            <EmptyState icon={FolderOpen} title={`Nothing for semester ${semester} yet`} description={inBranch ? 'Other branches may have shared subjects for it.' : 'If you have notes or papers for it, share them and you get the credit.'}>
              {inBranch && <Button onClick={() => setBranch('ALL')}>Show every branch</Button>}
              <Link className="btn btn-brand" href="/vault?tab=submit"><Upload size={16} aria-hidden="true" /> Share a resource</Link>
            </EmptyState>
          )}
        </section>
      )}

      {!searching && top.length > 2 && (
        <section className="card stack stack-sm" aria-labelledby="popular-title">
          <h2 className="h4" id="popular-title">Popular this week</h2>
          <ol className="popular-list">
            {top.map(({ subject, opens }) => (
              <li key={subject.slug}><Link href={`/vault/subject/${subject.slug}`}>{subject.name}</Link><span className="small muted">{opens.toLocaleString('en-IN')} {opens === 1 ? 'open' : 'opens'}</span></li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
