'use client';

import { Check, Crown, Swords } from 'lucide-react';
import { useMemo } from 'react';
import { rankFor, weeklyQuests } from '@/lib/study/ranks.mjs';
import type { StudySession } from '@/lib/study/focus.mjs';

/** The student's study rank and this week's quests, from their own focus log. */
export function RankQuests({ log, today }: { log: StudySession[]; today: string }) {
  const rank = useMemo(() => rankFor(log), [log]);
  const quests = useMemo(() => weeklyQuests(log, today), [log, today]);
  return (
    <section className="card stack rank-card" aria-labelledby="rank-title">
      <div className="rank-head">
        <span className="rank-crest" aria-hidden="true"><Crown size={20} /></span>
        <div>
          <h3 id="rank-title" style={{ margin: 0 }}>{rank.current.name}</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {rank.hours} h studied{rank.next ? `. ${rank.hoursToNext} h more to become ${rank.next.name}.` : '. The highest rank.'}
          </p>
        </div>
      </div>
      {rank.next && (
        <div className="rank-track" role="progressbar" aria-label={`Progress to ${rank.next.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rank.progress * 100)}>
          <span style={{ width: `${rank.progress * 100}%` }} />
        </div>
      )}
      <h4 className="small" style={{ margin: 0 }}><Swords size={14} aria-hidden="true" /> This week&apos;s quests</h4>
      <ul className="quest-list">
        {quests.map(quest => (
          <li key={quest.id} data-done={quest.done || undefined}>
            <span className="quest-mark" aria-hidden="true">{quest.done ? <Check size={13} /> : null}</span>
            <span>{quest.title}</span>
            <span className="small muted">{quest.value}/{quest.goal}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
