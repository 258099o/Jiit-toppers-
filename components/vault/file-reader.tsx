'use client';

import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Circle, CircleCheck, Download, ExternalLink, Flag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import '@/app/(site)/vault/vault.css';
import { EXAM_LABEL } from '@/lib/vault/classify.mjs';
import type { VaultItem } from '@/lib/vault/query.mjs';
import { nameAndType, readable, sharedByStudent, useDoneFiles, useSavedFiles } from './use-vault';

/** Reads files one after another: next, done and save without going back to the list. */
export function FileReader({ reading, queue, onMove, onClose, onReport }: { /** Set when the reader may report a file another student shared. */ onReport?: (item: VaultItem) => void; reading: VaultItem | null; queue: VaultItem[]; onMove: (item: VaultItem) => void; onClose: () => void }) {
  const { doneIn, toggle: toggleDone } = useDoneFiles();
  const { isSaved, toggle: toggleSaved } = useSavedFiles();
  const [loaded, setLoaded] = useState<string | null>(null);
  // Files that cannot be shown here would only interrupt; they stay in the list.
  const files = useMemo(() => (reading ? queue.filter(item => item.id === reading.id || readable(item)) : []), [queue, reading]);
  const at = reading ? files.findIndex(item => item.id === reading.id) : -1;
  const previous = files[at - 1];
  const next = files[at + 1];

  useEffect(() => {
    if (!reading) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft' && previous) onMove(previous);
      if (event.key === 'ArrowRight' && next) onMove(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reading, previous, next, onMove]);

  const src = reading && readable(reading);
  const done = reading !== null && doneIn(reading.subjectSlug).includes(reading.id);
  const saved = reading !== null && isSaved(reading.id);
  return (
    <Dialog
      open={reading !== null}
      onClose={onClose}
      title={reading ? nameAndType(reading.title)[0] : 'Preview'}
      description={reading && ([reading.subject, reading.exam && EXAM_LABEL[reading.exam], reading.year].filter(Boolean).join(', ') || undefined)}
      size="xl"
      footer={reading && (
        <div className="reader-foot">
          {files.length > 1 && (
            <div className="reader-steps">
              <button type="button" className="btn btn-secondary" disabled={!previous} aria-label="Previous file" onClick={() => previous && onMove(previous)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <span className="small" role="status">{at + 1} of {files.length}</span>
              <button type="button" className="btn btn-secondary" data-autofocus disabled={!next} aria-label="Next file" onClick={() => next && onMove(next)}>Next <ChevronRight size={18} aria-hidden="true" /></button>
            </div>
          )}
          <div className="reader-tools">
            {reading.subjectSlug && <button type="button" className="btn btn-brand" aria-pressed={done} onClick={() => toggleDone(reading.subjectSlug, reading.id)}>{done ? <CircleCheck size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />} Done</button>}
            <button type="button" className="icon-btn" aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save for later'} title={saved ? 'Remove from saved' : 'Save for later'} onClick={() => toggleSaved(reading.id)}>{saved ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}</button>
            {reading.download && <a className="icon-btn" href={reading.download} target="_blank" rel="noopener noreferrer" aria-label="Download this file" title="Download"><Download size={18} aria-hidden="true" /></a>}
            <a className="icon-btn" href={reading.href} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" title="Open in a new tab"><ExternalLink size={18} aria-hidden="true" /></a>
            {onReport && sharedByStudent(reading) && <button type="button" className="icon-btn" aria-label="Report this file" title="Report this file" onClick={() => onReport(reading)}><Flag size={18} aria-hidden="true" /></button>}
          </div>
        </div>
      )}
    >
      {reading && src && (
        <div className="reader-page">
          {loaded !== reading.id && <p className="small muted reader-wait" role="status">Opening… If it stays blank, open it in a new tab.</p>}
          {/* A new frame per file, so the browser's Back button is not filled with files. */}
          <iframe key={reading.id} className="vault-preview" src={src} title={reading.title} allow="fullscreen" onLoad={() => setLoaded(reading.id)} />
        </div>
      )}
    </Dialog>
  );
}
