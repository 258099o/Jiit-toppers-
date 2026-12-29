'use client';

import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/display';
import { Button, SearchInput } from '@/components/ui/interactive';
import { EXAM_LABEL, VAULT_EXAMS, VAULT_KIND_LABEL, type VaultExam, type VaultKind } from '@/lib/vault/classify.mjs';
import type { SubjectShelf, VaultItem } from '@/lib/vault/query.mjs';
import { subjectSections } from '@/lib/vault/overview.mjs';
import styles from './subject-overview.module.css';
import { VaultFileList } from './file-list';
import { useDoneFiles, useRecentSubjects } from './use-vault';

const NO_YEAR = 'Year not given';
/** Past papers read best year by year; everything else is one list. */
function byYear(items: VaultItem[]) {
  const years = new Map<string, VaultItem[]>();
  for (const item of items) {
    const year = item.year ? String(item.year) : NO_YEAR;
    years.set(year, [...(years.get(year) ?? []), item]);
  }
  return [...years];
}

/** All files of one subject, narrowed by type or name, with what the student has finished. */
export function SubjectFiles({ shelf, voted, canVote, notices, shareHref }: { shelf: SubjectShelf; voted: string[]; canVote: boolean; /** How many announcements are shown on the page. */ notices: number; shareHref: string }) {
  // One type at a time, starting with the first; "Every type" is a choice, not the default.
  const [picked, setKind] = useState<VaultKind | 'ALL'>(shelf.groups[0].kind);
  const [query, setQuery] = useState('');
  const [exam, setExam] = useState<VaultExam | null>(null);
  const searching = query.trim() !== '';
  const kind = searching || picked === 'ALL' ? null : picked;
  const { doneIn } = useDoneFiles();
  const { visit } = useRecentSubjects();
  useEffect(() => { visit(shelf.slug); }, [shelf.slug, visit]);

  const groups = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return shelf.groups
      .filter(group => !kind || group.kind === kind)
      .map(group => ({ ...group, items: group.items.filter(item => { const text = `${item.title} ${item.exam ?? ''} ${item.year ?? ''}`.toLowerCase(); return terms.every(term => text.includes(term)); }) }))
      .filter(group => group.items.length > 0);
  }, [shelf.groups, kind, query]);
  const papers = groups.find(group => group.kind === 'PYQ')?.items ?? [];
  const exams = VAULT_EXAMS.filter(value => papers.some(item => item.exam === value));
  // A search can leave the chosen exam with nothing; then every paper found is shown.
  const only = exam && exams.includes(exam) ? exam : null;
  const shownPapers = only ? papers.filter(item => item.exam === only) : papers;
  // The reader goes from file to file in the order they are on the page.
  const queue = groups.flatMap(group => (group.kind === 'PYQ' ? byYear(shownPapers).flatMap(([, items]) => items) : group.items));
  const finished = doneIn(shelf.slug);
  const done = shelf.groups.reduce((sum, group) => sum + group.items.filter(item => finished.includes(item.id)).length, 0);
  const list = (items: VaultItem[], label: string) => <VaultFileList items={items} queue={queue} voted={voted} canVote={canVote} hideSubject label={label} />;

  const sections = subjectSections(shelf.groups);
  const missing = sections.some(section => section.count === 0);
  const files = (count: number) => (count ? `${count} ${count === 1 ? 'file' : 'files'}` : 'None yet');
  const show = (value: VaultKind) => {
    setQuery('');
    setKind(value);
    document.getElementById('subject-files')?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="stack stack-lg">
      <section className="card stack stack-sm" aria-labelledby="subject-overview">
        <h2 className="h4" id="subject-overview">What is here</h2>
        <ul className={styles.grid}>
          {sections.map(section => (
            <li key={section.kind}>
              {section.count > 0
                ? <button type="button" className={styles.item} aria-pressed={!searching && picked === section.kind} onClick={() => show(section.kind)}><strong className="small">{VAULT_KIND_LABEL[section.kind]}</strong><span className="tiny muted">{files(section.count)}</span></button>
                : <div className={`${styles.item} ${styles.empty}`}><span className="small">{VAULT_KIND_LABEL[section.kind]}</span><span className="tiny muted">{files(0)}</span></div>}
            </li>
          ))}
          <li>
            {notices > 0
              ? <a className={styles.item} href="#subject-notices"><strong className="small">Announcements</strong><span className="tiny muted">{notices} on this page</span></a>
              : <div className={`${styles.item} ${styles.empty}`}><span className="small">Announcements</span><span className="tiny muted">None yet</span></div>}
          </li>
        </ul>
        {missing && <p className="small muted">Have something that is missing? <Link href={shareHref}>Share it</Link>. A moderator checks it before it is listed.</p>}
      </section>
      <section className="card stack" id="subject-files" aria-label="Narrow the files">
        <div className="picker-steps">
          <label className="field">
            <span className="field-label">Type of file</span>
            <select className="select" value={searching ? 'ALL' : picked} disabled={searching || shelf.groups.length === 1} onChange={event => setKind(event.target.value as VaultKind | 'ALL')}>
              {shelf.groups.map(group => <option key={group.kind} value={group.kind}>{VAULT_KIND_LABEL[group.kind]} ({group.items.length})</option>)}
              {(shelf.groups.length > 1 || searching) && <option value="ALL">Every type ({shelf.total})</option>}
            </select>
          </label>
          <div className="field">
            <span className="field-label" aria-hidden="true">Or search all of them</span>
            <SearchInput value={query} onChange={setQuery} label="Find a file in this subject" placeholder="File name, year or exam" />
          </div>
        </div>
        <div className="stack stack-sm">
          <p className="small muted" role="status">{done > 0 ? `${done} of ${shelf.total} files done` : 'Tick a file when you have finished it to track your progress.'}</p>
          {done > 0 && <div className="progress file-progress" aria-hidden="true"><div className="progress-fill is-success" style={{ width: `${(done / shelf.total) * 100}%` }} /></div>}
        </div>
      </section>

      {groups.length === 0 && (
        <EmptyState icon={SearchX} title="No files match" description="Try a shorter name or another type.">
          <Button onClick={() => { setQuery(''); setKind('ALL'); }}>Show all files</Button>
        </EmptyState>
      )}
      {groups.map(group => (
        <section key={group.kind} className="card stack stack-sm" aria-labelledby={`${group.kind}-title`}>
          <h2 className="h4" id={`${group.kind}-title`}>{VAULT_KIND_LABEL[group.kind]}</h2>
          {group.kind === 'PYQ' && exams.length > 1 && (
            <div className="chip-group" role="group" aria-label="Which exam">
              <button type="button" className="chip" aria-pressed={only === null} onClick={() => setExam(null)}>Every exam</button>
              {exams.map(value => <button key={value} type="button" className="chip" aria-pressed={only === value} onClick={() => setExam(value)}>{EXAM_LABEL[value]}<span className="chip-count">{papers.filter(item => item.exam === value).length}</span></button>)}
            </div>
          )}
          {group.kind === 'PYQ'
            ? byYear(shownPapers).map(([year, items], _, all) => <div key={year} className="stack stack-sm">{(all.length > 1 || year !== NO_YEAR) && <h3 className="h5">{year}</h3>}{list(items, `Papers, ${year}`)}</div>)
            : list(group.items, VAULT_KIND_LABEL[group.kind])}
        </section>
      ))}
    </div>
  );
}
