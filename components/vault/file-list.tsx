'use client';

import '@/app/(site)/vault/vault.css';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, CircleCheck, Circle, Download, FileText, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';
import { branchByCode } from '@/lib/study/branches.mjs';
import { shareMessage } from '@/lib/resources/share-form.mjs';
import { EXAM_LABEL, VAULT_KIND_LABEL } from '@/lib/vault/classify.mjs';
import type { VaultItem } from '@/lib/vault/query.mjs';
import { FileReader } from './file-reader';
import { countOpen, fileSize, nameAndType, readable, sharedResourceId, useDoneFiles, useRecentFiles, useSavedFiles } from './use-vault';

/** One line describing a file. Only says what is known. */
function describe(item: VaultItem, hideSubject: boolean) {
  const where = item.campus ? `Sector ${item.campus}` : null;
  const branches = item.branches.length > 0 && item.branches.length <= 3 ? item.branches.map(code => branchByCode(code)?.short ?? code).join(', ') : null;
  return [
    hideSubject ? null : item.semester ? `Semester ${item.semester}` : null,
    branches, where,
    item.exam ? EXAM_LABEL[item.exam] : null,
    item.year ? String(item.year) : null,
    fileSize(item.size),
    item.credit && item.credit !== 'JIIT Toppers' ? `Shared by ${item.credit}` : null,
  ].filter(Boolean).join(', ');
}

/** Files with open, save, download and helpful actions. Used by the library and the subject pages. */
export function VaultFileList({ items, voted, canVote = true, hideSubject = false, label, queue = items }: { /** Files the reader steps through; this list unless the page shows several. */ queue?: VaultItem[]; items: VaultItem[]; voted: string[]; /** Off for visitors, whose vote could not be counted once. */ canVote?: boolean; hideSubject?: boolean; label: string }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { isSaved, toggle } = useSavedFiles();
  const { remember } = useRecentFiles();
  const { doneIn, toggle: toggleDone } = useDoneFiles();
  const [reading, setReading] = useState<VaultItem | null>(null);
  const [votes, setVotes] = useState<Record<string, { helpful: number; voted: boolean }>>({});

  const used = (item: VaultItem) => { remember(item.id); countOpen(item.subjectSlug); };
  const open = (event: React.MouseEvent, item: VaultItem) => {
    used(item);
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    if (!readable(item)) return;
    event.preventDefault();
    setReading(item);
  };

  const vote = async (item: VaultItem) => {
    const now = votes[item.id] ?? { helpful: item.helpful, voted: voted.includes(item.id) };
    const next = !now.voted;
    setVotes(prev => ({ ...prev, [item.id]: { helpful: Math.max(0, now.helpful + (next ? 1 : -1)), voted: next } }));
    const result = await request<{ helpful: number; voted: boolean }>('/api/vault/votes', { method: 'PUT', body: { id: item.id, helpful: next } });
    setVotes(prev => ({ ...prev, [item.id]: result.ok ? { helpful: result.data.helpful, voted: result.data.voted } : now }));
    if (!result.ok) toast.error('Your vote was not saved', messageFor(result));
  };

  const report = async (item: VaultItem) => {
    // The reader closes first: two dialogs at once would fight over the keyboard.
    setReading(null);
    const answer = await confirm({
      title: 'Report this file?',
      description: `${item.title}. A moderator will check it. The person who shared it is not told who reported it.`,
      confirmLabel: 'Send report',
      requireReason: { label: 'What is wrong with it?', placeholder: 'Wrong subject, unreadable, not allowed to be shared…', maxLength: 300 },
    });
    if (!answer.confirmed) return;
    const result = await request(`/api/resources/${encodeURIComponent(sharedResourceId(item))}/report`, { method: 'POST', body: { reason: answer.reason } });
    if (result.ok) toast.success('Thanks, a moderator will check this file.');
    else toast.error('Your report was not sent', shareMessage(result.error) ?? messageFor(result));
  };

  return (
    <>
      <ul className={`list vault-files${hideSubject ? ' is-compact' : ''}`} aria-label={label}>
        {items.map(item => {
          const saved = isSaved(item.id);
          const mark = votes[item.id] ?? { helpful: item.helpful, voted: voted.includes(item.id) };
          const [name, type] = nameAndType(item.title);
          const meta = [type, describe(item, hideSubject)].filter(Boolean).join(', ');
          const done = doneIn(item.subjectSlug).includes(item.id);
          return (
            <li key={item.id} className="list-item vault-file" data-done={done || undefined}>
              <span className="icon-tile icon-tile-sm vault-file-icon" aria-hidden="true"><FileText size={16} /></span>
              <div className="list-item-body">
                <a className="list-item-title vault-file-title" href={item.href} target="_blank" rel="noopener noreferrer" onClick={event => open(event, item)}>{name}</a>
                {!hideSubject && item.subject && (
                  <Link className="small vault-file-subject" href={`/vault/subject/${item.subjectSlug}`}>{item.subject}{item.code ? ` (${item.code})` : ''}</Link>
                )}
                {(!hideSubject || meta) && <span className="list-item-meta">{[hideSubject ? null : VAULT_KIND_LABEL[item.kind], meta].filter(Boolean).join(', ')}</span>}
              </div>
              <div className="vault-file-actions">
                {canVote && <button type="button" className="btn btn-ghost btn-sm" aria-pressed={mark.voted} aria-label={`Helpful: ${item.title}${mark.helpful ? `, ${mark.helpful} so far` : ''}`} title="Mark as helpful" onClick={() => void vote(item)}>
                  <ThumbsUp size={16} fill={mark.voted ? 'currentColor' : 'none'} aria-hidden="true" />{mark.helpful > 0 ? mark.helpful : null}
                </button>}
                {hideSubject && item.subjectSlug && (
                  <button type="button" className="icon-btn" aria-pressed={done} aria-label={`${done ? 'Mark as not done' : 'Mark as done'}: ${item.title}`} title={done ? 'Mark as not done' : 'Mark as done'} onClick={() => toggleDone(item.subjectSlug, item.id)}>
                    {done ? <CircleCheck size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="icon-btn" aria-pressed={saved} aria-label={`${saved ? 'Remove from saved' : 'Save'}: ${item.title}`} title={saved ? 'Remove from saved' : 'Save for later'} onClick={() => toggle(item.id)}>
                  {saved ? <BookmarkCheck size={17} aria-hidden="true" /> : <Bookmark size={17} aria-hidden="true" />}
                </button>
                {item.download && (
                  <a className="icon-btn" href={item.download} target="_blank" rel="noopener noreferrer" aria-label={`Download: ${item.title}`} title="Download" onClick={() => used(item)}><Download size={17} aria-hidden="true" /></a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <FileReader
        reading={reading}
        queue={queue}
        onMove={item => { used(item); setReading(item); }}
        onClose={() => setReading(null)}
        onReport={canVote ? item => void report(item) : undefined}
      />
    </>
  );
}
