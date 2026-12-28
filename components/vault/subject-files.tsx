'use client';

import { SearchX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/display';
import { Button, SearchInput } from '@/components/ui/interactive';
import { VAULT_KIND_LABEL, type VaultKind } from '@/lib/vault/classify.mjs';
import type { SubjectShelf, VaultItem } from '@/lib/vault/query.mjs';
import { VaultFileList } from './file-list';
import { useDoneFiles, useRecentSubjects } from './use-vault';

/** Past papers read best year by year; everything else is one list. */
function byYear(items: VaultItem[]) {
  const years = new Map<string, VaultItem[]>();
  for (const item of items) {
    const year = item.year ? String(item.year) : 'Year not given';
    years.set(year, [...(years.get(year) ?? []), item]);
  }
  return [...years];
}

/** All files of one subject, narrowed by type or name, with what the student has finished. */
export function SubjectFiles({ shelf, voted, canVote }: { shelf: SubjectShelf; voted: string[]; canVote: boolean }) {
  // One type at a time, starting with the first; "Every type" is a choice, not the default.
  const [picked, setKind] = useState<VaultKind | 'ALL'>(shelf.groups[0].kind);
  const [query, setQuery] = useState('');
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
  const finished = doneIn(shelf.slug);
  const done = shelf.groups.reduce((sum, group) => sum + group.items.filter(item => finished.includes(item.id)).length, 0);
  const list = (items: VaultItem[], label: string) => <VaultFileList items={items} voted={voted} canVote={canVote} hideSubject label={label} />;

  return (
    <div className="stack stack-lg">
      <section className="card stack" aria-label="Narrow the files">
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
          <div className="progress" aria-hidden="true"><div className="progress-fill is-success" style={{ width: `${(done / shelf.total) * 100}%` }} /></div>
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
          {group.kind === 'PYQ' && group.items.some(item => item.year)
            ? byYear(group.items).map(([year, items]) => <div key={year} className="stack stack-sm"><h3 className="h5">{year}</h3>{list(items, `Papers, ${year}`)}</div>)
            : list(group.items, VAULT_KIND_LABEL[group.kind])}
        </section>
      ))}
    </div>
  );
}
