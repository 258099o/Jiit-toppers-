'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Layers, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { FLASHCARDS_KEY, MAX_CARDS, deckStats, dueCards, parseCards, review, type Flashcard } from '@/lib/study/leitner.mjs';

const isCards = (v: unknown): v is Flashcard[] => Array.isArray(v);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const makeId = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 12);

/** Flashcards with spaced repetition (Leitner boxes), saved to the account when signed in. */
export function Flashcards() {
  const [cards, setCards] = useLocalStorageState<Flashcard[]>(FLASHCARDS_KEY, [], isCards);
  const [deck, setDeck] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [newDeck, setNewDeck] = useState('');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  // "Today's three": a short daily round instead of the whole queue.
  const [round, setRound] = useState<number | null>(null);
  const day = today();
  const stats = useMemo(() => deckStats(cards, day), [cards, day]);
  const queue = useMemo(() => dueCards(cards, day, deck), [cards, day, deck]);
  const current = round === 0 ? undefined : queue[0];

  const answer = useCallback((knewIt: boolean) => {
    if (!current) return;
    setCards(prev => prev.map(card => (card.id === current.id ? review(card, knewIt, day) : card)));
    setFlipped(false);
    setRound(r => (r === null ? null : Math.max(0, r - 1)));
  }, [current, day, setCards]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!current || (event.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (event.key === ' ') { event.preventDefault(); setFlipped(f => !f); }
      else if (flipped && event.key === '1') answer(false);
      else if (flipped && event.key === '2') answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, flipped, answer]);

  const add = () => {
    const fresh = parseCards(text, newDeck || deck || 'General', day, makeId);
    if (!fresh.length) { setNote('Write one card per line as: question | answer'); return; }
    const room = MAX_CARDS - cards.length;
    setCards(prev => [...prev, ...fresh.slice(0, Math.max(0, room))]);
    setNote(room < fresh.length ? `Added ${Math.max(0, room)}; the limit is ${MAX_CARDS} cards.` : `Added ${fresh.length} ${fresh.length === 1 ? 'card' : 'cards'}.`);
    setText('');
  };

  return (
    <div className="grid grid-2">
      <section className="card stack study-card" aria-labelledby="cards-review">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 id="cards-review" style={{ margin: 0 }}>Review</h3>
          <select className="input input-sm" style={{ maxWidth: 200 }} aria-label="Deck" value={deck ?? ''} onChange={e => { setDeck(e.target.value || null); setFlipped(false); }}>
            <option value="">All decks</option>
            {stats.map(s => <option key={s.deck} value={s.deck}>{s.deck} ({s.due} due)</option>)}
          </select>
        </div>
        {round === 0 ? (
          <div className="stack stack-sm">
            <p className="small">Today&apos;s three are done. {queue.length > 0 ? `${queue.length} more ${queue.length === 1 ? 'card is' : 'cards are'} due.` : ''}</p>
            {queue.length > 0 && <button type="button" className="btn btn-secondary btn-sm" style={{ justifySelf: 'start' }} onClick={() => setRound(null)}>Keep going</button>}
          </div>
        ) : !current ? (
          <p className="small muted">{cards.length ? 'Nothing due. Cards you know come back after 1, 3, 7, 14 and 30 days.' : 'Add your first cards on the right.'}</p>
        ) : (
          <>
            <button type="button" className={`flashcard${flipped ? ' is-flipped' : ''}`} onClick={() => setFlipped(f => !f)} aria-label={flipped ? 'Hide answer' : 'Show answer'}>
              <span className="tiny muted">{current.deck} · box {current.box} · {round !== null ? `${round} left today` : `${queue.length} due`}</span>
              <span className="flashcard-front">{current.front}</span>
              {flipped ? <span className="flashcard-back">{current.back}</span> : <span className="small muted">Tap or press Space to see the answer</span>}
            </button>
            {round === null && !flipped && queue.length > 3 && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={() => setRound(3)}>Just today&apos;s three</button>
            )}
            {flipped && (
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => answer(false)}><RotateCcw size={15} aria-hidden="true" /> Again <kbd>1</kbd></button>
                <button type="button" className="btn btn-brand" onClick={() => answer(true)}><Check size={15} aria-hidden="true" /> Got it <kbd>2</kbd></button>
              </div>
            )}
          </>
        )}
      </section>
      <section className="card stack study-card" aria-labelledby="cards-add">
        <h3 id="cards-add" className="row" style={{ gap: 8 }}><Layers size={18} aria-hidden="true" /> Add cards</h3>
        <label className="field"><span>Deck</span><input className="input" value={newDeck} onChange={e => setNewDeck(e.target.value)} placeholder={deck ?? 'e.g. DSA'} maxLength={60} list="card-decks" /></label>
        <datalist id="card-decks">{stats.map(s => <option key={s.deck} value={s.deck} />)}</datalist>
        <label className="field"><span>One card per line: question | answer</span>
          <textarea className="input" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder={'What is a stack? | A last-in, first-out list\nTime complexity of binary search | O(log n)'} />
        </label>
        <button type="button" className="btn btn-brand btn-sm" style={{ justifySelf: 'start' }} onClick={add} disabled={!text.trim()}><Plus size={14} aria-hidden="true" /> Add</button>
        {note && <p className="small muted" role="status" style={{ margin: 0 }}>{note}</p>}
        {stats.length > 0 && (
          <ul className="list">
            {stats.map(s => (
              <li key={s.deck} className="list-item">
                <div className="list-item-body"><span className="list-item-title">{s.deck}</span><span className="list-item-meta">{s.total} {s.total === 1 ? 'card' : 'cards'}, {s.due} due, {s.mastered} learned</span></div>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Delete deck ${s.deck}`} onClick={() => { if (window.confirm(`Delete all ${s.total} cards in ${s.deck}?`)) setCards(prev => prev.filter(c => c.deck !== s.deck)); }}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
