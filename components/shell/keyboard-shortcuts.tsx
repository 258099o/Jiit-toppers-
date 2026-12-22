'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { toggleMode } from '@/lib/client/display-modes';

const GO: Array<{ key: string; href: string; label: string }> = [
  { key: 'h', href: '/', label: 'Home' },
  { key: 't', href: '/timetable', label: 'Timetable' },
  { key: 'm', href: '/mess', label: 'Mess menu' },
  { key: 'e', href: '/exams', label: 'Exams' },
  { key: 'a', href: '/academics', label: 'Academics' },
  { key: 'v', href: '/vault', label: 'Study Vault' },
  { key: 'c', href: '/calendar', label: 'Calendar' },
  { key: 'p', href: '/portal', label: 'My JIIT' },
  { key: 's', href: '/settings', label: 'Settings' },
];
export const SHORTCUT_EVENT = 'jt-shortcuts';

const typing = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

/** Single-key shortcuts (never while typing) and the "?" list of them. */
export function KeyboardShortcuts() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const pendingG = useRef(0);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]') && event.key !== '?') return;
      const key = event.key.toLowerCase();
      if (event.key === '?') { event.preventDefault(); setOpen(o => !o); return; }
      if (Date.now() - pendingG.current < 1200) {
        pendingG.current = 0;
        const target = GO.find(item => item.key === key);
        if (target) { event.preventDefault(); router.push(target.href); }
        return;
      }
      if (key === 'g') { pendingG.current = Date.now(); return; }
      if (key === 'f' && !event.shiftKey) {
        const on = toggleMode('calm');
        toast.info(on ? 'Focus mode on' : 'Focus mode off', on ? 'The fort and Topper are hidden. Press F to bring them back.' : undefined);
      } else if (key === 'r' && !event.shiftKey) {
        const on = toggleMode('reading');
        toast.info(on ? 'Reading mode on' : 'Reading mode off', on ? 'Press R to switch back.' : undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(SHORTCUT_EVENT, show);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(SHORTCUT_EVENT, show); };
  }, [router, toast]);

  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Keyboard shortcuts" description="They work anywhere except while you are typing.">
      <dl className="shortcut-list">
        <div><dt><kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd></dt><dd>Search</dd></div>
        <div><dt><kbd>F</kbd></dt><dd>Focus mode: hide the fort and Topper</dd></div>
        <div><dt><kbd>R</kbd></dt><dd>Reading mode: larger text</dd></div>
        {GO.map(item => <div key={item.key}><dt><kbd>G</kbd> then <kbd>{item.key.toUpperCase()}</kbd></dt><dd>{item.label}</dd></div>)}
        <div><dt><kbd>?</kbd></dt><dd>Show this list</dd></div>
      </dl>
    </Dialog>
  );
}
