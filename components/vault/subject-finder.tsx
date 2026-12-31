'use client';

import './subject-card.css';
import Link from 'next/link';
import { FolderOpen, Layers, Pin, SearchX, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '@/components/ui/display';
import { Button, SearchInput } from '@/components/ui/interactive';
import { BRANCHES, BRANCH_CODES, branchByCode } from '@/lib/study/branches.mjs';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { findSubjects, type SubjectCard as Subject } from '@/lib/vault/query.mjs';
import { SandookLootView } from './sandook-chest';
import { SubjectCard } from './subject-card';
import { SubjectIcon } from './subject-icon';
import { useRecentSubjects, useShelf } from './use-vault';

const BRANCH_KEY = 'jiit-toppers:vault-branch:v1';
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const isBranchChoice = (value: unknown): value is string => value === 'ALL' || (typeof value === 'string' && (BRANCH_CODES as readonly string[]).includes(value));
type SortMode = 'default' | 'files';
type SemesterChoice = number | 'ALL' | null;

/**
 * Arrange subjects logically so paired Theory & Lab courses sit right beside each other
 * (e.g. Physics I -> Physics Lab I, Basic Electronics -> Basic Electronics Lab) instead of drifting apart A-Z.
 */
function subjectPairKey(name: string): { root: string; isLab: boolean } {
  const isLab = /\blab\b/i.test(name);
  const root = name
    .toLowerCase()
    .replace(/\blab\b/g, ' ')
    .replace(/\bsdf\b/g, 'software development fundamentals')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return { root, isLab };
}

function arrangeSubjects(list: Subject[], sortBy: SortMode): Subject[] {
  if (sortBy === 'files') {
    return [...list].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }
  return [...list].sort((a, b) => {
    const ka = subjectPairKey(a.name);
    const kb = subjectPairKey(b.name);
    const cmp = ka.root.localeCompare(kb.root, 'en', { numeric: true });
    if (cmp !== 0) return cmp;
    if (ka.isLab !== kb.isLab) return ka.isLab ? 1 : -1;
    return a.name.localeCompare(b.name, 'en', { numeric: true });
  });
}

/**
 * Choose a branch and semester (or view All Subjects cleanly grouped Sem 1 -> Sem 5)
 * to inspect every subject's color-matched Castle Sandook.
 */
export function SubjectFinder({ subjects, popular, initialSemester, mySemester = null, myBranch = null }: { subjects: Subject[]; popular: { slug: string; opens: number }[]; /** From the link or the student's profile; null asks for it. */ initialSemester: number | null; mySemester?: number | null; myBranch?: string | null }) {
  const [semester, setSemester] = useState<SemesterChoice>(initialSemester);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('default');
  // A link that names a semester but no branch means every branch.
  const [branch, setBranch] = useLocalStorageState<string>(BRANCH_KEY, myBranch ?? (initialSemester ? 'ALL' : ''), isBranchChoice);
  const { shelf } = useShelf();
  const { recentSubjects } = useRecentSubjects();

  const [opened, setOpened] = useState<{ slug: string; paletteIdx?: number } | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  const bySlug = useMemo(() => new Map(subjects.map(subject => [subject.slug, subject])), [subjects]);
  const pick = (slugs: string[]) => slugs.flatMap(slug => bySlug.get(slug) ?? []);
  const inBranch = branch === 'ALL' || branch === '' ? null : branch;
  const searching = query.trim() !== '';
  const showingAllSemesters = !searching && branch !== '' && semester === 'ALL';
  const ready = searching || (branch !== '' && semester !== null);

  const shown = useMemo(() => {
    if (searching) {
      return arrangeSubjects(findSubjects(subjects, { semester: null, branch: null, q: query }), sortBy);
    }
    if (semester === 'ALL') {
      const filtered = subjects.filter(card => !inBranch || card.branches.length === 0 || card.branches.includes(inBranch));
      return arrangeSubjects(filtered, sortBy);
    }
    const found = findSubjects(subjects, { semester, branch: inBranch, q: query });
    return arrangeSubjects(found, sortBy);
  }, [subjects, semester, inBranch, query, sortBy, searching]);

  // Grouped by Semester 1..8 when showing "All semesters / All Subjects"
  const groupedBySemester = useMemo(() => {
    if (!showingAllSemesters) return [];
    let runningIdx = 0;
    return SEMESTERS.flatMap(semNum => {
      const semSubjects = arrangeSubjects(
        shown.filter(s => s.semesters.includes(semNum)),
        sortBy,
      );
      if (!semSubjects.length) return [];
      return [{
        semester: semNum,
        items: semSubjects.map(subject => ({ subject, paletteIndex: runningIdx++ })),
      }];
    });
  }, [showingAllSemesters, shown, sortBy]);

  const counts = useMemo(() => new Map(SEMESTERS.map(value => [value, findSubjects(subjects, { semester: value, branch: inBranch }).length])), [subjects, inBranch]);

  const openedSubject = useMemo(() => {
    if (!opened) return null;
    return shown.find(s => s.slug === opened.slug) ?? bySlug.get(opened.slug) ?? null;
  }, [opened, shown, bySlug]);

  const pinned = pick(shelf);
  const recent = pick(recentSubjects.filter(slug => !shelf.includes(slug))).slice(0, 4);
  const top = popular.flatMap(entry => { const subject = bySlug.get(entry.slug); return subject ? [{ subject, opens: entry.opens }] : []; }).slice(0, 5);
  const title = searching
    ? `${shown.length} ${shown.length === 1 ? 'subject matches' : 'subjects match'}`
    : semester === 'ALL'
      ? `${inBranch ? `${branchByCode(inBranch)?.short ?? inBranch} · ` : ''}All subjects (${shown.length})`
      : `${inBranch ? `${branchByCode(inBranch)?.short ?? inBranch}, semester` : 'Semester'} ${semester} subjects`;

  const choose = (raw: string) => {
    const next: SemesterChoice = raw === 'ALL' ? 'ALL' : Number(raw);
    setSemester(next);
    setOpened(null);
    const url = new URL(window.location.href);
    if (next === 'ALL') url.searchParams.delete('sem');
    else url.searchParams.set('sem', String(next));
    window.history.replaceState(window.history.state, '', url);
  };

  const showAllSubjects = () => {
    setBranch('ALL');
    setSemester('ALL');
    setQuery('');
    setOpened(null);
  };

  const openSandook = (subject: Subject, paletteIdx?: number) => {
    setOpened({ slug: subject.slug, paletteIdx });
  };

  // State 2: Centered solid BGMI Sandook Loot Popup Modal (all other subjects hidden)
  if (openedSubject) {
    return (
      <div ref={topAnchorRef} className="stack stack-lg sandook-focus-wrap">
        <SandookLootView
          key={openedSubject.slug}
          subject={openedSubject}
          paletteIndex={opened?.paletteIdx}
          onBack={() => setOpened(null)}
        />
      </div>
    );
  }

  return (
    <div ref={topAnchorRef} className="stack stack-lg">
      <section className="card stack subject-picker" aria-labelledby="picker-title">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="h4" id="picker-title" style={{ margin: 0 }}>Find your study material</h2>
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`chip${branch === 'ALL' && semester === 'ALL' && !searching ? ' is-active' : ''}`}
              onClick={showAllSubjects}
            >
              <Layers size={14} aria-hidden="true" /> All subjects ({subjects.length})
            </button>
            {ready && shown.length > 1 && (
              <label className="field field-inline">
                <span className="tiny muted">Sort</span>
                <select className="select select-sm" aria-label="Sort subjects" value={sortBy} onChange={e => setSortBy(e.target.value as SortMode)}>
                  <option value="default">Arranged (Theory + Lab)</option>
                  <option value="files">Most Files</option>
                </select>
              </label>
            )}
          </div>
        </div>
        <div className="picker-steps picker-pair">
          <label className="field">
            <span className="field-label">Branch</span>
            <select className="select" value={branch} onChange={event => { setBranch(event.target.value); setOpened(null); }}>
              <option value="" disabled>Select your branch</option>
              <option value="ALL">All branches</option>
              {BRANCHES.map(entry => <option key={entry.code} value={entry.code}>{entry.short}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Semester</span>
            <select className="select" value={branch && semester ? String(semester) : ''} disabled={!branch} onChange={event => choose(event.target.value)}>
              <option value="" disabled>{branch ? 'Select your semester' : 'Select a branch first'}</option>
              <option value="ALL">All semesters ({subjects.length} subjects)</option>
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
        <section className="stack stack-lg" aria-labelledby="subjects-title">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 className="h4 vault-heading" id="subjects-title" aria-live="polite">{title}</h2>
            {shown.length > 0 && (
              <span className="sandook-code-pill">{shown.length} {shown.length === 1 ? 'Sandook' : 'Sandooks'} · Click to open</span>
            )}
          </div>

          {showingAllSemesters && groupedBySemester.length > 0 ? (
            <div className="stack stack-lg">
              {groupedBySemester.map(group => (
                <div key={group.semester} className="stack">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 className="h5 vault-heading" style={{ margin: 0 }}>Semester {group.semester}</h3>
                    <span className="sandook-count-pill">{group.items.length} subjects</span>
                  </div>
                  <ul className="subject-grid sandook-grid">
                    {group.items.map(({ subject, paletteIndex }) => (
                      <SubjectCard
                        key={`${group.semester}-${subject.slug}`}
                        subject={subject}
                        paletteIndex={paletteIndex}
                        showSemester={false}
                        onSelectSandook={openSandook}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : shown.length > 0 ? (
            <ul className="subject-grid sandook-grid">
              {shown.map((subject, idx) => (
                <SubjectCard
                  key={subject.slug}
                  subject={subject}
                  paletteIndex={idx}
                  showSemester={searching}
                  onSelectSandook={openSandook}
                />
              ))}
            </ul>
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
