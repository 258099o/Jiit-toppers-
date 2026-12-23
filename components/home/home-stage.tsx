'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowUp, LogIn } from 'lucide-react';
import { OwlFigure } from '@/components/assistant/topper-pet';
import { ASK_TOPPER_EVENT } from '@/lib/site/events';
import { useTodayLine } from '@/components/home/today-hero';

const ASK = ['What’s my next class?', 'Can I skip Friday?', 'What’s for dinner?', 'Quiz me for my next exam'];
const ask = (prompt: string) => window.dispatchEvent(new CustomEvent(ASK_TOPPER_EVENT, { detail: { prompt } }));

/**
 * The top of the home page: a short title, Topper saying what matters right
 * now, and one box to ask anything. Everything in the speech bubble is worked
 * out from the student's own timetable and the JIIT calendar.
 */
export function HomeStage({ title, lead, signedIn }: { title: string; lead: string; signedIn: boolean }) {
  const line = useTodayLine();
  const [text, setText] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const prompt = text.trim();
    if (!prompt) return;
    ask(prompt);
    setText('');
  };
  return (
    <section className="stage" aria-labelledby="hero-title">
      <span className="stage-word" aria-hidden="true">Toppers</span>
      <div className="stage-copy">
        <h1 id="hero-title" className="stage-title">{title}</h1>
        <p className="stage-lead">{lead}</p>
      </div>

      <div className="stage-owl">
        <p className="stage-bubble" role="status" aria-live="polite">
          {line ? <><strong>{line.headline}</strong>{line.sub && <span>{line.sub}</span>}</> : <strong>&nbsp;</strong>}
        </p>
        <button type="button" className="stage-owl-btn" onClick={() => ask('What should I do today?')} aria-label="Ask Topper what to do today">
          <OwlFigure mood="wave" />
        </button>
      </div>

      <form className="ask-bar" onSubmit={submit} role="search" aria-label="Ask Topper">
        <label htmlFor="home-ask" className="sr-only">Ask Topper anything</label>
        <input id="home-ask" value={text} onChange={e => setText(e.target.value)} placeholder="Ask Topper: attendance, exams, rooms, the mess…" autoComplete="off" maxLength={300} />
        <button type="submit" className="ask-send" aria-label="Ask" disabled={!text.trim()}><ArrowUp size={18} aria-hidden="true" /></button>
      </form>
      <div className="ask-chips" aria-label="Try asking">
        {ASK.map(q => <button key={q} type="button" className="chip" onClick={() => ask(q)}>{q}</button>)}
      </div>

      {!signedIn && (
        <Link href="/sign-in?next=/" className="btn btn-brand btn-lg stage-cta"><LogIn size={18} aria-hidden="true" /> Sign in with college email</Link>
      )}
    </section>
  );
}
