'use client';

import './subject-card.css';
import Link from 'next/link';
import { FolderOpen, Pin, PinOff } from 'lucide-react';
import { VAULT_KINDS, VAULT_KIND_LABEL } from '@/lib/vault/classify.mjs';
import type { SubjectCard as Subject } from '@/lib/vault/query.mjs';
import { SubjectSandookGraphic, sandookPaletteOf } from './sandook-chest';
import { useDoneFiles, useShelf } from './use-vault';

function kindSummary(subject: Subject) {
  const parts: string[] = [];
  let rest = 0;
  for (const kind of VAULT_KINDS) {
    const n = subject.kinds[kind] ?? 0;
    if (!n) continue;
    if (parts.length < 2) parts.push(`${n} ${VAULT_KIND_LABEL[kind].toLowerCase()}`);
    else rest += n;
  }
  return [...parts, rest > 0 ? `${rest} ${parts.length ? 'more' : rest === 1 ? 'file' : 'files'}` : null].filter(Boolean).join(', ');
}

/**
 * Each subject rendered AS a genuine 3D Treasure Sandook chest (wider domed trunk + rear hinges + tapered body).
 * All pills, engraved subject name, file count, Pin toggle, and Open action live strictly inside the two yellow chest straps.
 */
export function SubjectCard({
  subject,
  paletteIndex,
  showSemester = false,
  onSelectSandook,
}: {
  subject: Subject;
  paletteIndex?: number;
  showSemester?: boolean;
  onSelectSandook?: (subject: Subject, idx?: number) => void;
}) {
  const { isPinned, toggle } = useShelf();
  const { doneIn } = useDoneFiles();
  const pinned = isPinned(subject.slug);
  const done = Math.min(subject.total, doneIn(subject.slug).length);
  const palette = sandookPaletteOf(subject.slug, paletteIndex);
  const fileCountLabel = `${subject.total} ${subject.total === 1 ? 'File' : 'Files'}`;
  const semLabel = showSemester && subject.semesters.length ? `Sem ${subject.semesters.join(', ')}` : null;

  return (
    <li
      className={`subject-card sandook-card sandook-chest-tile${onSelectSandook ? ' is-interactive' : ''}`}
      style={{
        '--sandook-top': palette.woodTop,
        '--sandook-mid': palette.woodMid,
        '--sandook-deep': palette.woodDeep,
        '--sandook-rim': palette.rimLight,
        '--sandook-tint': palette.woodTop,
        '--sandook-glow': palette.glow,
        '--sandook-accent': palette.accent,
      } as React.CSSProperties}
      onClick={event => {
        if (!onSelectSandook) return;
        const target = event.target as HTMLElement;
        if (target.closest('button')) return;
        onSelectSandook(subject, paletteIndex);
      }}
    >
      <SubjectSandookGraphic slug={subject.slug} paletteIndex={paletteIndex} />

      <div className="sandook-chest-overlay">
        {/* Top lid bay strictly inside the two yellow straps */}
        <div className="sandook-chest-lid-meta">
          <span className="sandook-code-pill">{subject.code ?? 'JIIT CORE'}</span>
          <span className="sandook-count-pill">{fileCountLabel}</span>
          {semLabel && <span className="sandook-kind-pill">{semLabel}</span>}
        </div>

        {/* Front wooden chest bay strictly inside the two yellow straps */}
        <div className="sandook-chest-face">
          <Link
            className="subject-card-link"
            href={`/vault/subject/${subject.slug}`}
            onClick={event => {
              if (!onSelectSandook) return;
              if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
              event.preventDefault();
              onSelectSandook(subject, paletteIndex);
            }}
          >
            {subject.name}
          </Link>

          <span className="subject-card-files">{kindSummary(subject) || 'Curated JIIT vault'}</span>

          <div className="sandook-chest-footer">
            {done > 0 && (
              <span className="subject-card-done">
                <span className="progress" aria-hidden="true">
                  <span className="progress-fill" style={{ display: 'block', width: `${(done / subject.total) * 100}%` }} />
                </span>
                <span>{done}/{subject.total} done</span>
              </span>
            )}

            <button
              type="button"
              className="subject-card-pin sandook-tile-pin"
              aria-pressed={pinned}
              aria-label={`${pinned ? 'Take off' : 'Keep on'} my shelf: ${subject.name}`}
              title={pinned ? 'Take off my shelf' : 'Keep on my shelf'}
              onClick={() => toggle(subject.slug)}
            >
              {pinned ? <PinOff size={13} aria-hidden="true" /> : <Pin size={13} aria-hidden="true" />}
            </button>

            {onSelectSandook ? (
              <button
                type="button"
                className="sandook-row-open"
                aria-label={`Open ${subject.name} Sandook`}
                onClick={() => onSelectSandook(subject, paletteIndex)}
              >
                <FolderOpen size={12} aria-hidden="true" />
                <span>Open &rsaquo;</span>
              </button>
            ) : (
              <Link className="sandook-row-open" href={`/vault/subject/${subject.slug}`} aria-label={`Open ${subject.name}`}>
                <FolderOpen size={12} aria-hidden="true" />
                <span>Open &rsaquo;</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
