'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useEarlyTyping } from '@/components/ui/use-early-typing';

/** Button with a built-in pending state. Variant names map to `.btn-*` classes. */
export function Button({
  variant = 'secondary',
  size,
  loading = false,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'brand' | 'secondary' | 'soft' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'lg';
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`btn btn-${variant}${size ? ` btn-${size}` : ''} ${className}`.trim()}
      disabled={rest.disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  const field = useEarlyTyping(value, onChange);
  return (
    <label className="search">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden="true" />
      <input ref={field} className="input" type="search" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />
    </label>
  );
}

/** Animated accordion. Each item is independently expandable. */
export function Accordion({ items, defaultOpen }: { items: { id: string; title: ReactNode; content: ReactNode }[]; defaultOpen?: string }) {
  const [open, setOpen] = useState<string | null>(defaultOpen ?? null);
  const baseId = useId();
  return (
    <div className="accordion">
      {items.map(item => {
        const expanded = open === item.id;
        return (
          <div className="accordion-item" key={item.id}>
            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                className="accordion-trigger"
                aria-expanded={expanded}
                aria-controls={`${baseId}-${item.id}`}
                id={`${baseId}-${item.id}-trigger`}
                onClick={() => setOpen(expanded ? null : item.id)}
              >
                <span>{item.title}</span>
                <ChevronDown size={18} aria-hidden="true" />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  id={`${baseId}-${item.id}`}
                  role="region"
                  aria-labelledby={`${baseId}-${item.id}-trigger`}
                  className="accordion-panel"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="accordion-panel-inner">{item.content}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/** Dropdown menu with outside-click and Escape dismissal plus arrow-key navigation. */
export function Menu({ trigger, label, children, align = 'right' }: { trigger: ReactNode; label: string; children: ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        wrapRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const items = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
        if (!items.length) return;
        event.preventDefault();
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
        items[next].focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    const focusTimer = window.setTimeout(() => wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(), 20);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} aria-label={label} onClick={() => setOpen(value => !value)}>
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label={label}
            className="menu"
            style={align === 'left' ? { left: 0, right: 'auto', transformOrigin: 'top left' } : undefined}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18 }}
            onClick={event => {
              if ((event.target as HTMLElement).closest('[role="menuitem"]')) setOpen(false);
            }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <span
      className="tooltip-wrap"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      aria-describedby={visible ? id : undefined}
    >
      {children}
      <AnimatePresence>
        {visible && (
          <motion.span id={id} role="tooltip" className="tooltip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Page-number pagination with ellipsis compression. */
export function Pagination({ page, pageCount, onChange, label = 'Pagination' }: { page: number; pageCount: number; onChange: (page: number) => void; label?: string }) {
  if (pageCount <= 1) return null;
  const pages: (number | 'gap')[] = [];
  for (let current = 1; current <= pageCount; current += 1) {
    if (current === 1 || current === pageCount || Math.abs(current - page) <= 1) pages.push(current);
    else if (pages[pages.length - 1] !== 'gap') pages.push('gap');
  }
  return (
    <nav className="pagination" aria-label={label}>
      <button type="button" className="page-btn" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft size={16} />
      </button>
      {pages.map((item, index) =>
        item === 'gap' ? (
          <span key={`gap-${index}`} className="muted" aria-hidden="true">…</span>
        ) : (
          <button key={item} type="button" className="page-btn" aria-current={item === page ? 'page' : undefined} onClick={() => onChange(item)}>
            {item}
          </button>
        ),
      )}
      <button type="button" className="page-btn" onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="Next page">
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} />;
}

export function usePaged<T>(items: T[], pageSize: number, resetKey: string) {
  const [state, setState] = useState({ page: 1, key: resetKey });
  const page = state.key === resetKey ? state.page : 1;
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pageCount);
  return {
    page: safePage,
    pageCount,
    pageItems: items.slice((safePage - 1) * pageSize, safePage * pageSize),
    setPage: (next: number) => setState({ page: Math.max(1, Math.min(pageCount, next)), key: resetKey }),
  };
}
