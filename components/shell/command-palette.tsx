'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CornerDownLeft, Search, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dashboardNav, primaryNav, quickActions } from '@/lib/site/nav';
import { NavIcon } from './nav-icon';

type Entry = { id: string; label: string; hint: string; href: string; keywords: string; kind: 'page' | 'action'; icon?: (typeof primaryNav)[number]['icon'] };

const entries: Entry[] = [
  ...[dashboardNav, ...primaryNav].map(item => ({ id: item.href, label: item.label, hint: item.description, href: item.href, keywords: item.keywords, kind: 'page' as const, icon: item.icon })),
  ...quickActions.map(action => ({ id: `action-${action.label}`, label: action.label, hint: action.hint, href: action.href, keywords: action.keywords, kind: 'action' as const })),
];

function score(entry: Entry, query: string) {
  const haystack = `${entry.label} ${entry.hint} ${entry.keywords}`.toLowerCase();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.some(term => !haystack.includes(term))) return -1;
  return (entry.label.toLowerCase().startsWith(terms[0] ?? '') ? 2 : 0) + (entry.kind === 'page' ? 1 : 0);
}

/** ⌘K / Ctrl+K command palette for jumping between sections and common actions. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return entries.slice(0, 12);
    return entries
      .map(entry => ({ entry, s: score(entry, q) }))
      .filter(item => item.s >= 0)
      .sort((a, b) => b.s - a.s)
      .map(item => item.entry)
      .slice(0, 12);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  const go = (entry: Entry | undefined) => {
    if (!entry) return;
    onClose();
    setQuery('');
    router.push(entry.href);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="dialog-root" style={{ placeItems: 'start center', paddingTop: '12vh' }}>
          <motion.div className="dialog-backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Search JIIT Toppers"
            style={{ width: 'min(620px, 100%)', borderRadius: 22 }}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.14 } }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onKeyDown={event => {
              if (event.key === 'Escape') { event.preventDefault(); onClose(); }
              else if (event.key === 'ArrowDown') { event.preventDefault(); setActive(index => Math.min(results.length - 1, index + 1)); }
              else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(0, index - 1)); }
              else if (event.key === 'Enter') { event.preventDefault(); go(results[active]); }
              else if (event.key === 'Tab') { event.preventDefault(); inputRef.current?.focus(); }
            }}
          >
            <div className="search" style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
              <Search size={18} aria-hidden="true" style={{ left: 26 }} />
              <input
                ref={inputRef}
                className="input"
                style={{ border: 0, boxShadow: 'none', paddingLeft: 44, fontSize: '1rem' }}
                placeholder="Search pages and actions…"
                value={query}
                onChange={event => { setQuery(event.target.value); setActive(0); }}
                role="combobox"
                aria-expanded="true"
                aria-controls="command-results"
                aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
                aria-label="Search pages and actions"
              />
            </div>
            <ul id="command-results" role="listbox" className="list" style={{ padding: 8, maxHeight: '52vh', overflowY: 'auto' }}>
              {results.length === 0 && <li className="muted small" style={{ padding: 16 }}>No matches for “{query}”. Try “attendance”, “notes” or “resume”.</li>}
              {results.map((entry, index) => (
                <li
                  key={entry.id}
                  id={`cmd-${entry.id}`}
                  role="option"
                  aria-selected={index === active}
                  className="menu-item"
                  style={{ background: index === active ? 'var(--surface-2)' : undefined, cursor: 'pointer' }}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(entry)}
                >
                  <span className="icon-tile icon-tile-sm" aria-hidden="true">
                    {entry.icon ? <NavIcon name={entry.icon} size={16} /> : <Zap size={16} />}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="truncate" style={{ display: 'block' }}>{entry.label}</span>
                    <span className="tiny muted">{entry.hint}</span>
                  </span>
                  {index === active ? <CornerDownLeft size={15} aria-hidden="true" className="muted" /> : <ArrowRight size={15} aria-hidden="true" className="muted" />}
                </li>
              ))}
            </ul>
            <div className="row tiny muted" style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', justifyContent: 'space-between' }}>
              <span><span className="kbd">↑</span> <span className="kbd">↓</span> to move · <span className="kbd">Enter</span> to open</span>
              <span><span className="kbd">Esc</span> to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
