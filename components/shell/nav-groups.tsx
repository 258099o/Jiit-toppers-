'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { NavIcon } from '@/components/shell/nav-icon';
import { dashboardNav, navGroups, type NavGroup } from '@/lib/site/nav';

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * The desktop header's sections: "Today" plus three labelled groups. Each
 * group opens a panel of its pages with a line on what each is for; it closes
 * on a click outside, on Escape and whenever the page changes.
 */
export function NavGroups({ pathname }: { pathname: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
  }
  const ref = useRef<HTMLDivElement | null>(null);
  const prefetchedRef = useRef<Set<string>>(new Set());

  const warmHref = useCallback(
    (href: string) => {
      const clean = href.split('?')[0];
      if (!clean || prefetchedRef.current.has(clean)) return;
      prefetchedRef.current.add(clean);
      try {
        router.prefetch(clean);
      } catch {
        // Ignore prefetch failures while offline.
      }
    },
    [router],
  );

  // Lazily warm high-traffic sibling routes after initial hydration so tab switches stay crisp.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ['/dashboard', '/campus', '/academics', '/calendar', '/hackathons', '/timetable'].forEach(warmHref);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [warmHref]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(null); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const id = open;
        setOpen(null);
        ref.current?.querySelector<HTMLButtonElement>(`[data-group="${id}"]`)?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const today = isActive(pathname, dashboardNav.href);
  return (
    <nav className="nav-groups" aria-label="Main" ref={ref}>
      <Link href={dashboardNav.href} className="nav-group-btn" aria-current={today ? 'page' : undefined}>
        {today && <motion.span layoutId="nav-group-indicator" className="nav-group-indicator" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
        <span>Today</span>
      </Link>
      {navGroups.map(group => (
        <Group
          key={group.id}
          group={group}
          pathname={pathname}
          open={open === group.id}
          onWarm={() => group.items.forEach(item => warmHref(item.href))}
          onToggle={() => setOpen(current => (current === group.id ? null : group.id))}
        />
      ))}
    </nav>
  );
}

function Group({ group, pathname, open, onWarm, onToggle }: { group: NavGroup; pathname: string; open: boolean; onWarm: () => void; onToggle: () => void }) {
  const panelId = useId();
  const current = group.items.find(item => isActive(pathname, item.href));
  return (
    <div className="nav-group">
      <button
        type="button"
        className="nav-group-btn"
        data-group={group.id}
        data-current={current ? true : undefined}
        aria-expanded={open}
        aria-controls={panelId}
        onMouseEnter={onWarm}
        onFocus={onWarm}
        onClick={() => {
          onWarm();
          onToggle();
        }}
      >
        {current && <motion.span layoutId="nav-group-indicator" className="nav-group-indicator" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
        <span>{group.label}</span>
        {current && <span className="nav-group-current">{current.label}</span>}
        <ChevronDown size={14} aria-hidden="true" className="nav-group-chevron" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            className="nav-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <p className="nav-panel-hint">{group.hint}</p>
            <ul>
              {group.items.map(item => (
                <li key={item.href}>
                  <Link href={item.href} className="nav-panel-link" aria-current={isActive(pathname, item.href) ? 'page' : undefined}>
                    <span className="nav-panel-icon"><NavIcon name={item.icon} size={18} /></span>
                    <span className="nav-panel-text"><strong>{item.label}</strong><small>{item.description}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
