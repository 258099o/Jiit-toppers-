'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

type Vote = -1 | 0 | 1;

export function DiscussionVote({ id, score, value, canVote }: { id: string; score: number; value: Vote; canVote: boolean }) {
  const [mark, setMark] = useState({ score, value });
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function vote(direction: -1 | 1) {
    if (sending.current || !canVote) return;
    sending.current = true;
    setBusy(true);
    const before = mark;
    const next = before.value === direction ? 0 : direction;
    setMark({ value: next, score: before.score + next - before.value });
    const result = await request<{ score: number; value: Vote }>(`/api/community/discussions/${id}/vote`, { method: 'PUT', body: { value: next } });
    setMark(result.ok ? result.data : before);
    if (!result.ok) toast.error('Your vote was not saved', messageFor(result));
    sending.current = false;
    setBusy(false);
  }
  return <div className="row discussion-vote" role="group" aria-label="Post votes">
    <Button variant={mark.value === 1 ? 'soft' : 'ghost'} size="sm" aria-label="Upvote post" aria-pressed={mark.value === 1} disabled={!canVote || busy} onClick={() => void vote(1)}><ArrowUp size={16} aria-hidden="true" /></Button>
    <span className="small strong" aria-live="polite" aria-label={`Post score ${mark.score}`}>{mark.score}</span>
    <Button variant={mark.value === -1 ? 'soft' : 'ghost'} size="sm" aria-label="Downvote post" aria-pressed={mark.value === -1} disabled={!canVote || busy} onClick={() => void vote(-1)}><ArrowDown size={16} aria-hidden="true" /></Button>
  </div>;
}
