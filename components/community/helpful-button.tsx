'use client';

import { useRef, useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

/** Marks a reply as helpful. The count moves at once and goes back if it could not be saved. */
export function HelpfulButton({ replyId, helpful, voted }: { replyId: string; helpful: number; voted: boolean }) {
  const toast = useToast();
  const [mark, setMark] = useState({ helpful, voted });
  const sending = useRef(false);

  const vote = async () => {
    if (sending.current) return;
    sending.current = true;
    const before = mark;
    const next = !before.voted;
    setMark({ helpful: Math.max(0, before.helpful + (next ? 1 : -1)), voted: next });
    const result = await request<{ helpful: number; voted: boolean }>(`/api/community/replies/${replyId}/helpful`, { method: 'PUT', body: { helpful: next } });
    sending.current = false;
    setMark(result.ok ? result.data : before);
    if (!result.ok) toast.error('Your vote was not saved', messageFor(result));
  };

  return (
    <Button variant={mark.voted ? 'soft' : 'ghost'} size="xs" onClick={() => void vote()} aria-pressed={mark.voted}>
      <ThumbsUp size={13} aria-hidden="true" /> Helpful{mark.helpful > 0 && ` (${mark.helpful})`}
    </Button>
  );
}
