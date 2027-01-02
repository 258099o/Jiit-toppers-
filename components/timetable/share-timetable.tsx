'use client';

import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useConfirm } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import { MAX_SLOTS } from '@/lib/timetable/timetable.mjs';
import { decodeTimetable, encodeTimetable } from '@/lib/timetable/share.mjs';
import { useTimetable } from './use-timetable';

const newId = () =>
  typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
    ? window.crypto.randomUUID().slice(0, 18)
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Copies (or shares) a link that carries the whole timetable. */
export function ShareTimetableButton() {
  const [slots] = useTimetable();
  const toast = useToast();
  const share = async () => {
    const url = `${window.location.origin}/timetable#share=${encodeTimetable(slots)}`;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Our JIIT timetable', text: 'Open this to add our section’s timetable to JIIT Toppers.', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Link copied', 'Send it to your section. Opening it offers to import these classes.');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') toast.error('Couldn’t copy the link', 'Your browser blocked the clipboard.');
    }
  };
  return <Button onClick={() => void share()} disabled={slots.length === 0}><Link2 size={15} aria-hidden="true" /> Share with classmates</Button>;
}

/** Opens a shared timetable link: shows what it holds and imports on request. */
export function SharedTimetableImport() {
  const [slots, setSlots] = useTimetable();
  const confirm = useConfirm();
  const toast = useToast();
  const [hash, setHash] = useState('');

  // Read the link on load, and again if it is pasted into an open page.
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    const t = window.setTimeout(read, 0);
    window.addEventListener('hashchange', read);
    return () => { window.clearTimeout(t); window.removeEventListener('hashchange', read); };
  }, []);

  useEffect(() => {
    const match = hash.match(/^#share=([A-Za-z0-9_-]+)$/);
    if (!match) return;
    const t = window.setTimeout(async () => {
      setHash('');
      // Remove the data from the address bar so it isn't shared again by accident.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      const incoming = decodeTimetable(match[1], newId);
      if (!incoming) { toast.error('This timetable link is damaged', 'Ask for the link again.'); return; }
      const days = new Set(incoming.map(s => s.day)).size;
      const subjects = new Set(incoming.map(s => s.subject)).size;
      const choice = await confirm({
        title: `Import ${incoming.length} shared classes?`,
        description: `${subjects} subjects across ${days} days. ${slots.length ? 'Replace your timetable, or add these classes to it?' : 'They will be saved as your timetable.'}`,
        confirmLabel: slots.length ? 'Replace mine' : 'Import',
        cancelLabel: slots.length ? 'Add to mine' : 'Cancel',
      });
      if (!slots.length && !choice.confirmed) return;
      setSlots(prev => (choice.confirmed ? incoming : [...prev, ...incoming].slice(0, MAX_SLOTS)));
      toast.success(`Imported ${incoming.length} classes`, 'Check them under Edit classes.');
    }, 0);
    return () => window.clearTimeout(t);
  }, [hash, slots.length, setSlots, confirm, toast]);
  return null;
}
