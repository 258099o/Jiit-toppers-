'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { UsersRound } from 'lucide-react';
import { Button, Switch } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';
import type { BatchPick } from '@/lib/timetable/batch.mjs';
import { sharedSlots } from '@/lib/timetable/batch.mjs';
import { useNow, useTimetable } from './use-timetable';
import { OfficialBatchModalButton } from './official-batch-preset';

type Shared = { batch: string | null; sharing: boolean; timetable: BatchPick | null; official?: boolean };
const newId = () =>
  typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
    ? window.crypto.randomUUID().slice(0, 18)
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function useBatch(enabled: boolean) {
  const [shared, setShared] = useState<Shared | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void request<Shared>('/api/timetable/batch').then(result => { if (alive && result.ok) setShared(result.data); });
    return () => { alive = false; };
  }, [enabled]);
  return [shared, setShared] as const;
}

/** For a student with no timetable yet: their batch's, ready to use, or the one question that finds it. */
export function BatchOffer({ batch }: { batch: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [, setSlots] = useTimetable();
  const [shared] = useBatch(batch !== null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!batch) {
    const save = async (event: FormEvent) => {
      event.preventDefault();
      if (!typed.trim()) { setError('Enter your batch, like B7.'); return; }
      setBusy(true);
      setError('');
      const result = await request('/api/me', { method: 'PATCH', body: { batch: typed.trim() } });
      setBusy(false);
      if (!result.ok) { setError(fieldErrorsFor(result).batch ?? messageFor(result)); return; }
      router.refresh();
    };
    return (
      <form className="batch-offer" onSubmit={save} noValidate>
        <label className="field"><span>Which batch are you in?</span>
          <input className="input" maxLength={8} autoCapitalize="characters" autoComplete="off" placeholder="B7" value={typed} aria-invalid={Boolean(error) || undefined} onChange={event => { setTyped(event.target.value); setError(''); }} />
        </label>
        <Button variant="brand" type="submit" loading={busy}>Find my timetable</Button>
        {error && <p className="field-error" role="alert">{error}</p>}
      </form>
    );
  }
  if (!shared) return null;
  const pick = shared.timetable;
  if (!pick) return <p className="batch-offer small">Nobody in batch {batch} has shared a timetable yet. Add yours and you can share it with them. <Link href="/account">Change batch</Link></p>;

  if (shared.official) return <div className="batch-offer is-ready">
    <p className="batch-offer-title"><UsersRound size={17} aria-hidden="true" /> <strong>Official timetable for batch {batch}</strong></p>
    <p className="small muted">Confirm your programme, semester and registered electives against the source before loading classes.</p>
    <OfficialBatchModalButton initialBatch={batch} />
  </div>;

  const subjects = [...new Set(pick.slots.map(slot => slot.subject))];
  return (
    <div className="batch-offer is-ready" role="status">
      <p className="batch-offer-title"><UsersRound size={17} aria-hidden="true" /> <strong>Batch {batch}&apos;s timetable is ready</strong></p>
      <p className="small muted">{pick.slots.length} classes a week, shared by {pick.students === 1 ? 'one classmate' : `${pick.students} classmates`}: {subjects.slice(0, 4).join(', ')}{subjects.length > 4 ? ` and ${subjects.length - 4} more` : ''}.</p>
      <Button variant="brand" onClick={() => { setSlots(pick.slots.map(slot => ({ ...slot, id: newId() }))); toast.success('Your timetable is set', 'Check it once against JIIT’s own, and edit anything that differs.'); }}>Use this timetable</Button>
    </div>
  );
}

/** On the timetable page: get the batch's timetable, or share this one with it. */
export function BatchTimetable({ batch }: { batch: string | null }) {
  const [slots] = useTimetable();
  // Until this device's timetable has been read, it is not known which of the two applies.
  if (!useNow()) return null;
  return (
    <section className="card stack stack-sm" aria-labelledby="batch-title">
      <h2 className="h5" id="batch-title">Your batch</h2>
      {slots.length ? <ShareWithBatch batch={batch} /> : <BatchOffer batch={batch} />}
    </section>
  );
}

/** Shares this timetable with the batch, and keeps the shared copy up to date. */
function ShareWithBatch({ batch }: { batch: string | null }) {
  const toast = useToast();
  const [slots] = useTimetable();
  const [shared, setShared] = useBatch(batch !== null);
  const [busy, setBusy] = useState(false);
  const current = JSON.stringify(sharedSlots(slots));
  const sent = useRef<string | null>(null);
  const sharing = shared?.sharing ?? false;

  // An edit made while sharing reaches classmates too, once typing has settled.
  useEffect(() => {
    if (!sharing || current === '[]') return;
    if (sent.current === null) { sent.current = current; return; }
    if (sent.current === current) return;
    const timer = window.setTimeout(() => {
      void request('/api/timetable/batch', { method: 'PUT', body: { slots: JSON.parse(current) } }).then(result => { if (result.ok) sent.current = current; });
    }, 2_000);
    return () => window.clearTimeout(timer);
  }, [sharing, current]);

  if (!batch) return <p className="small muted"><Link href="/account">Add your class batch</Link> to share this timetable with your whole batch.</p>;
  if (!shared) return null;

  const change = async (on: boolean) => {
    setBusy(true);
    const result = await request('/api/timetable/batch', on ? { method: 'PUT', body: { slots: JSON.parse(current) } } : { method: 'DELETE' });
    setBusy(false);
    if (!result.ok) { toast.error('Nothing changed', messageFor(result)); return; }
    sent.current = on ? current : null;
    setShared({ ...shared, sharing: on });
    toast.success(on ? `Shared with batch ${batch}` : 'Stopped sharing', on ? 'Classmates without a timetable are offered this one.' : 'The shared copy is deleted.');
  };
  return (
    <div className="batch-share">
      <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Switch checked={sharing} onChange={on => void change(on)} disabled={busy || (!sharing && current === '[]')} label={`Share with batch ${batch}`} /><strong aria-hidden="true">Share with batch {batch}</strong></div>
      <p className="small muted">Classmates see your classes, times, rooms and teachers, never your name.</p>
    </div>
  );
}
