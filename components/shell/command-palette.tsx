'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CalendarDays, CornerDownLeft, FileText, MessageCircleQuestion, Search, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dateRange, KIND } from '@/lib/calendar/format';
import { calendarWithFests, EVENTS } from '@/lib/calendar/events.mjs';
import { ASK_TOPPER_EVENT } from '@/lib/site/events';
import { dashboardNav, primaryNav, quickActions } from '@/lib/site/nav';
import type { SearchHit } from '@/lib/server/search';
import { NavIcon } from './nav-icon';
import { toggleMode } from '@/lib/client/display-modes';
import { SHORTCUT_EVENT } from './keyboard-shortcuts';

type Entry = { id: string; label: string; hint: string; href: string; keywords: string; kind: 'page' | 'action' | 'calendar' | 'content' | 'ask'; icon?: (typeof primaryNav)[number]['icon'] };


const entries: Entry[] = [
  ...[dashboardNav, ...primaryNav].map(item => ({ id: item.href, label: item.label, hint: item.description, href: item.href, keywords: item.keywords, kind: 'page' as const, icon: item.icon })),
  ...quickActions.map(action => ({ id: `action-${action.label}`, label: action.label, hint: action.hint, href: action.href, keywords: action.keywords, kind: 'action' as const })),
];

const calendar: Entry[] = calendarWithFests().map(e => ({
  id: `cal-${e.start}-${e.title}`,
  label: e.title,
  hint: `${dateRange(e)} · ${KIND[e.kind].label} ${e.kind === 'festival' ? '' : ' · JIIT calendar'}`,
  href: e.href ?? `/calendar#m-${e.start.slice(0, 7)}`,
  keywords: `${KIND[e.kind].label} ${e.kind === 'break' ? 'holiday vacation' : ''} ${e.kind === 'exam' ? 'exams test datesheet' : ''}`,
  kind: 'calendar' as const,
}));
for (const event of EVENTS) {
  if (calendar.some(e => e.href === `/events/${event.slug}`)) continue;
  calendar.push({ id: `event-${event.slug}`, label: event.name, hint: 'Next date not announced yet', href: `/events/${event.slug}`, keywords: 'fest event', kind: 'calendar' });
}

const GROUP_LABEL: Record<Entry['kind'], string> = { page: 'Pages', action: 'Actions', calendar: 'Dates and fests', content: 'From the community', ask: 'Assistant' };

function score(entry: Entry, query: string) {
  const haystack = `${entry.label} ${entry.hint} ${entry.keywords}`.toLowerCase();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.some(term => !haystack.includes(term))) return -1;
  return (entry.label.toLowerCase().startsWith(terms[0] ?? '') ? 2 : 0) + (entry.kind === 'page' ? 1 : 0);
}

/** Search palette for jumping between sections and common actions. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [remote, setRemote] = useState<{ q: string; hits: SearchHit[]; loading: boolean }>({ q: '', hits: [], loading: false });

  // Content search: wait for a pause in typing, then ask the server.
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setRemote(current => ({ ...current, loading: true }));
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then(r => (r.ok ? r.json() : { hits: [] }))
        .then((data: { hits?: SearchHit[] }) => setRemote({ q, hits: data.hits ?? [], loading: false }))
        .catch(() => setRemote(current => (controller.signal.aborted ? current : { q, hits: [], loading: false })));
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return entries.slice(0, 12);
    const rank = (list: Entry[], n: number) =>
      list
        .map(entry => ({ entry, s: score(entry, q) }))
        .filter(item => item.s >= 0)
        .sort((a, b) => b.s - a.s)
        .map(item => item.entry)
        .slice(0, n);
    const content: Entry[] = remote.q === q ? remote.hits.map(hit => ({ id: hit.id, label: hit.title, hint: hit.hint, href: hit.href, keywords: '', kind: 'content' as const })) : [];
    const ask: Entry = { id: 'ask-topper', label: `Ask Topper: “${q}”`, hint: 'Get an answer from the assistant', href: '', keywords: '', kind: 'ask' };
    return [...rank(entries, 7), ...rank(calendar, 5), ...content.slice(0, 10), ask];
  }, [query, remote]);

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

  // Keep the highlighted result in view while moving with the arrow keys.
  useEffect(() => {
    if (open) document.getElementById(`cmd-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const go = (entry: Entry | undefined) => {
    if (!entry) return;
    onClose();
    setQuery('');
    if (entry.kind === 'ask') {
      window.dispatchEvent(new CustomEvent(ASK_TOPPER_EVENT, { detail: { prompt: query.trim() } }));
      return;
    }
    // Display modes and the shortcut list are commands, not pages.
    if (entry.href.startsWith('jt:')) {
      const command = entry.href.slice(3);
      if (command === 'shortcuts') window.dispatchEvent(new Event(SHORTCUT_EVENT));
      else if (command === 'calm' || command === 'reading') toggleMode(command);
      return;
    }
    // Official JIIT pages open in a new tab so the student keeps their place here.
    if (/^https?:\/\//.test(entry.href)) { window.open(entry.href, '_blank', 'noopener,noreferrer'); return; }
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
                placeholder="Search pages, dates, notes, discussions…"
                value={query}
                onChange={event => { setQuery(event.target.value); setActive(0); }}
                role="combobox"
                aria-expanded="true"
                aria-controls="command-results"
                aria-activedescendant={results[active] ? `cmd-opt-${active}` : undefined}
                aria-label="Search JIIT Toppers"
              />
            </div>
            <ul id="command-results" role="listbox" className="list" style={{ padding: 8, maxHeight: '52vh', overflowY: 'auto' }}>
              {results.map((entry, index) => (
                <Fragment key={entry.id}>
                {query.trim() && (index === 0 || results[index - 1].kind !== entry.kind) && <li role="presentation" className="cmd-group">{GROUP_LABEL[entry.kind]}</li>}
                <li
                  id={`cmd-opt-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className="menu-item"
                  style={{ background: index === active ? 'var(--surface-2)' : undefined, cursor: 'pointer' }}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(entry)}
                >
                  <span className="icon-tile icon-tile-sm" aria-hidden="true">
                    {entry.icon ? <NavIcon name={entry.icon} size={16} /> : entry.kind === 'calendar' ? <CalendarDays size={16} /> : entry.kind === 'content' ? <FileText size={16} /> : entry.kind === 'ask' ? <MessageCircleQuestion size={16} /> : <Zap size={16} />}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="truncate" style={{ display: 'block' }}>{entry.label}</span>
                    <span className="tiny muted">{entry.hint}</span>
                  </span>
                  {index === active ? <CornerDownLeft size={15} aria-hidden="true" className="muted" /> : <ArrowRight size={15} aria-hidden="true" className="muted" />}
                </li>
                </Fragment>
              ))}
            </ul>
            {remote.loading && query.trim().length >= 2 && <p className="tiny muted" style={{ padding: '0 16px 8px' }} aria-live="polite">Searching notes, discussions and events…</p>}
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
