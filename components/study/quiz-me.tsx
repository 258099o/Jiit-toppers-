'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BrainCircuit, CheckCircle2, ExternalLink, FileUp, Lightbulb, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { FLASHCARDS_KEY, MAX_CARDS, type Flashcard } from '@/lib/study/leitner.mjs';
import { asFlashcard, makeQuiz, MAX_NOTES, type QuizQuestion } from '@/lib/study/quiz.mjs';
import { extractQuestions, looksLikePractice, sameSubject } from '@/lib/study/questions.mjs';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { ASK_TOPPER_EVENT } from '@/lib/site/events';

const isList = <T,>(v: unknown): v is T[] => Array.isArray(v);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const makeId = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 12);
const PYQ_KEY = 'jiit-toppers:pyq-study-vault:v1';

type Source = 'notes' | 'classroom' | 'paper';
type Exam = { title: string; startsAt: string };
type SavedPaper = { id: string; title: string; subject: string; url: string; year: string };
type Course = { id: string; name: string };
type Attachment = { title: string; link: string };
type Item = { id: string; kind: 'work' | 'material' | 'announcement'; title: string; text: string; link: string; attachments: Attachment[] };
type Real = { id: string; text: string; source: string; link?: string };

type Phase =
  | { step: 'pick' }
  | { step: 'quiz'; questions: QuizQuestion[]; index: number; picked: number | null; right: number; missed: QuizQuestion[]; source: 'ai' | 'notes' }
  | { step: 'practice'; questions: Real[]; index: number; revise: Real[] }
  | { step: 'done'; total: number; right: number; missed: number; practice: boolean };

type Classroom =
  | { state: 'idle' | 'loading' | 'signed-out' | 'unconfigured' | 'disconnected' | 'error' }
  | { state: 'ready'; courses: Course[] };
type Material =
  | { state: 'idle' | 'loading' | 'error' }
  | { state: 'ready'; course: string; items: Item[]; materialsReadable: boolean };

/** The subject of the next exam on this device's planner, if any. */
function nextExamSubject(exams: Exam[]) {
  const now = Date.now();
  const next = exams
    .map(e => ({ title: String(e?.title ?? '').split(' · ')[0], at: new Date(e?.startsAt).getTime() }))
    .filter(e => e.title && Number.isFinite(e.at) && e.at > now)
    .sort((a, b) => a.at - b.at)[0];
  return next ? { subject: next.title, days: Math.max(0, Math.ceil((next.at - now) / 86_400_000)) } : null;
}

/**
 * Quiz me: questions from the student's own notes, from what their teachers
 * posted on Google Classroom (tutorials, assignments, posted material), or
 * from a past paper they paste. Two ways to practise: multiple-choice
 * questions (written by AI when a model is set up, otherwise by the built-in
 * quiz maker) and the real questions themselves, word for word, with a hint
 * from Topper on demand. Whatever you miss becomes flashcards.
 */
export function QuizMe() {
  const [, setCards] = useLocalStorageState<Flashcard[]>(FLASHCARDS_KEY, [], isList<Flashcard>);
  const [exams] = useLocalStorageState<Exam[]>(PLANNER_KEY, [], isList<Exam>);
  const [papers] = useLocalStorageState<SavedPaper[]>(PYQ_KEY, [], isList<SavedPaper>);
  const next = useMemo(() => nextExamSubject(exams), [exams]);

  const [source, setSource] = useState<Source>('notes');
  const [notes, setNotes] = useState('');
  const [paper, setPaper] = useState('');
  const [topic, setTopic] = useState('');
  const [phase, setPhase] = useState<Phase>({ step: 'pick' });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const [classroom, setClassroom] = useState<Classroom>({ state: 'idle' });
  const [courseId, setCourseId] = useState('');
  const [material, setMaterial] = useState<Material>({ state: 'idle' });
  const [chosen, setChosen] = useState<Set<string>>(new Set());

  // Classroom: the student's courses, with the next exam's course picked for them.
  useEffect(() => {
    if (source !== 'classroom' || classroom.state !== 'idle') return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setClassroom({ state: 'loading' });
      const res = await fetch('/api/classroom', { cache: 'no-store' }).catch(() => null);
      if (!live) return;
      if (!res) { setClassroom({ state: 'error' }); return; }
      if (res.status === 401) { setClassroom({ state: 'signed-out' }); return; }
      const body = await res.json().catch(() => null) as { status?: string; courses?: Course[] } | null;
      if (!live) return;
      if (body?.status === 'ok' && body.courses) {
        setClassroom({ state: 'ready', courses: body.courses });
        const match = next ? body.courses.find(c => sameSubject(c.name, next.subject)) : null;
        setCourseId((match ?? body.courses[0])?.id ?? '');
        if (match) setTopic(t => t || match.name.slice(0, 40));
      } else {
        setClassroom({ state: body?.status === 'unconfigured' ? 'unconfigured' : body?.status === 'disconnected' || body?.status === 'expired' ? 'disconnected' : 'error' });
      }
    }, 0);
    return () => { live = false; window.clearTimeout(timer); };
  }, [source, classroom.state, next]);

  // One course's posts, with its tutorials, sheets and past papers ticked.
  useEffect(() => {
    if (source !== 'classroom' || !courseId) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setMaterial({ state: 'loading' });
      const res = await fetch(`/api/classroom/material?course=${encodeURIComponent(courseId)}`, { cache: 'no-store' }).catch(() => null);
      const body = res?.ok ? await res.json().catch(() => null) as { status?: string; course?: string; items?: Item[]; materialsReadable?: boolean } | null : null;
      if (!live) return;
      if (body?.status !== 'ok' || !body.items) { setMaterial({ state: 'error' }); return; }
      const items = body.items;
      const practice = items.filter(i => i.text.trim() && (looksLikePractice(i.title) || extractQuestions(i.text).length > 0));
      setChosen(new Set((practice.length ? practice : items.filter(i => i.text.trim().length > 40)).slice(0, 12).map(i => i.id)));
      setMaterial({ state: 'ready', course: body.course ?? '', items, materialsReadable: Boolean(body.materialsReadable) });
    }, 0);
    return () => { live = false; window.clearTimeout(timer); };
  }, [source, courseId]);

  const courses = classroom.state === 'ready' ? classroom.courses : [];
  const items = material.state === 'ready' ? material.items : [];
  const materialsReadable = material.state === 'ready' && material.materialsReadable;
  const picked = useMemo(() => (material.state === 'ready' ? material.items.filter(i => chosen.has(i.id)) : []), [material, chosen]);
  const text = source === 'notes' ? notes : source === 'paper' ? paper : picked.map(i => `${i.title}\n${i.text}`).join('\n\n');
  const real: Real[] = useMemo(() => {
    if (source === 'classroom') return picked.flatMap(i => extractQuestions(i.text, i.id).map(q => ({ id: q.id, text: q.text, source: i.title, link: i.link }))).slice(0, 30);
    if (source === 'paper') return extractQuestions(paper, 'paper').map(q => ({ id: q.id, text: q.text, source: topic.trim() || 'Past paper' }));
    return [];
  }, [source, picked, paper, topic]);
  const deck = (topic.trim() || (material.state === 'ready' ? material.course : '') || 'Quiz').slice(0, 40);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 400_000 || !/\.(txt|md|markdown|csv)$/i.test(file.name)) { setNote('Upload a text file (.txt or .md) under 400 KB. For a PDF or a Google Doc, copy the text and paste it here.'); return; }
    const body = (await file.text()).slice(0, MAX_NOTES);
    if (source === 'paper') setPaper(body); else setNotes(body);
    if (!topic) setTopic(file.name.replace(/\.[^.]+$/, '').slice(0, 40));
    setNote(null);
  };

  const startQuiz = async () => {
    setBusy(true); setNote(null);
    let questions: QuizQuestion[] = [];
    let from: 'ai' | 'notes' = 'notes';
    const res = await fetch('/api/quiz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: text.slice(0, MAX_NOTES), count: 8 }) }).catch(() => null);
    if (res?.ok) {
      const body = await res.json().catch(() => null) as { questions?: QuizQuestion[] } | null;
      if (body?.questions?.length) { questions = body.questions; from = 'ai'; }
    }
    if (!questions.length) questions = makeQuiz(text, 8);
    setBusy(false);
    if (questions.length < 3) {
      setNote(real.length
        ? 'Not enough definitions here for multiple-choice questions. Practise the real questions instead.'
        : 'Not enough to ask about yet. Notes work best with definitions, like “A stack is a…”, and a few full sentences.');
      return;
    }
    setPhase({ step: 'quiz', questions, index: 0, picked: null, right: 0, missed: [], source: from });
  };

  const addCards = (cards: Array<{ front: string; back: string }>) => {
    if (!cards.length) return;
    setCards(prev => {
      const fresh = cards.filter(c => !prev.some(p => p.front === c.front)).map(c => ({ id: makeId(), deck, front: c.front, back: c.back, box: 1, due: today() }));
      return [...prev, ...fresh.slice(0, Math.max(0, MAX_CARDS - prev.length))];
    });
  };

  const pick = (i: number) => {
    if (phase.step !== 'quiz' || phase.picked !== null) return;
    const q = phase.questions[phase.index];
    const correct = i === q.answer;
    setPhase({ ...phase, picked: i, right: phase.right + (correct ? 1 : 0), missed: correct ? phase.missed : [...phase.missed, q] });
  };

  const nextQuiz = () => {
    if (phase.step !== 'quiz') return;
    if (phase.index + 1 < phase.questions.length) { setPhase({ ...phase, index: phase.index + 1, picked: null }); return; }
    addCards(phase.missed.map(asFlashcard));
    setPhase({ step: 'done', total: phase.questions.length, right: phase.right, missed: phase.missed.length, practice: false });
  };

  const mark = (canSolve: boolean) => {
    if (phase.step !== 'practice') return;
    const q = phase.questions[phase.index];
    const revise = canSolve ? phase.revise : [...phase.revise, q];
    if (phase.index + 1 < phase.questions.length) { setPhase({ ...phase, index: phase.index + 1, revise }); return; }
    addCards(revise.map(r => ({ front: r.text.slice(0, 400), back: `From ${r.source}${r.link ? ' (Google Classroom)' : ''}. Solve it again, then check with Topper.`.slice(0, 400) })));
    setPhase({ step: 'done', total: phase.questions.length, right: phase.questions.length - revise.length, missed: revise.length, practice: true });
  };

  const hint = (q: Real) => window.dispatchEvent(new CustomEvent(ASK_TOPPER_EVENT, { detail: { prompt: `Give me a hint for this question from ${q.source}, not the full solution. Ask me what I've tried first.\n\n${q.text}` } }));

  const toggle = (id: string) => setChosen(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <section className="card stack" aria-labelledby="quiz-title">
      <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
        <h2 id="quiz-title" className="h4 row" style={{ margin: 0, gap: 8 }}><BrainCircuit size={18} aria-hidden="true" /> Quiz me</h2>
        {next && phase.step === 'pick' && source !== 'classroom' && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => { setSource('classroom'); setTopic(t => t || next.subject.slice(0, 40)); }}>
            <Sparkles size={15} aria-hidden="true" /> {next.subject} exam {next.days === 0 ? 'today' : next.days === 1 ? 'tomorrow' : `in ${next.days} days`}: quiz from its Classroom
          </button>
        )}
      </div>

      {phase.step === 'pick' && (
        <>
          <div className="chip-group" role="group" aria-label="Quiz from">
            {([['notes', 'My notes'], ['classroom', 'Google Classroom'], ['paper', 'Past paper or tutorial']] as const).map(([value, label]) => (
              <button key={value} type="button" className={`chip${source === value ? ' is-active' : ''}`} aria-pressed={source === value} onClick={() => { setSource(value); setNote(null); }}>{label}</button>
            ))}
          </div>

          <label className="field"><span>Topic (names the flashcard deck)</span>
            <input className="input" value={topic} maxLength={40} placeholder="e.g. DSA unit 2" onChange={e => setTopic(e.target.value)} />
          </label>

          {source === 'notes' && (
            <label className="field"><span>Your notes</span>
              <textarea className="input" rows={7} maxLength={MAX_NOTES} value={notes} placeholder="Paste your notes here: definitions and full sentences work best." onChange={e => setNotes(e.target.value)} />
            </label>
          )}

          {source === 'paper' && (
            <>
              <label className="field"><span>Questions from a past paper or tutorial sheet</span>
                <textarea className="input" rows={7} maxLength={MAX_NOTES} value={paper} placeholder={'Paste the questions, e.g.\nQ1. State and prove Bayes’ theorem.\nQ2. Find the mean of…'} onChange={e => setPaper(e.target.value)} />
              </label>
              {paper.trim() && <p className="small muted" style={{ margin: 0 }}>{real.length ? `${real.length} question${real.length === 1 ? '' : 's'} found.` : 'No numbered questions found yet. Number them Q1, Q2… or 1., 2.'}</p>}
              {papers.length > 0 && (
                <details>
                  <summary className="small strong">Your saved papers ({papers.length})</summary>
                  <ul className="list" style={{ marginTop: 8 }}>
                    {papers.slice(0, 8).map(p => (
                      <li key={p.id} className="list-item">
                        <div className="list-item-body"><span className="list-item-title truncate">{p.title}</span><span className="list-item-meta">{[p.subject, p.year].filter(Boolean).join(' · ') || 'Past paper'}</span></div>
                        <a className="btn btn-ghost btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink size={13} aria-hidden="true" /></a>
                      </li>
                    ))}
                  </ul>
                  <p className="tiny muted" style={{ margin: '6px 0 0' }}>Open one, copy its questions and paste them above.</p>
                </details>
              )}
            </>
          )}

          {source === 'classroom' && (
            <div className="stack stack-sm">
              {classroom.state === 'loading' || classroom.state === 'idle' ? <p className="small muted" style={{ margin: 0 }}>Reading your classes…</p>
                : classroom.state === 'signed-out' ? <p className="small" style={{ margin: 0 }}><Link href="/sign-in?next=/exams%3Ftab%3Dstudy">Sign in</Link>, then connect Google Classroom, to quiz from your tutorials.</p>
                : classroom.state === 'unconfigured' ? <p className="small muted" style={{ margin: 0 }}>Google Classroom isn&apos;t set up on this site yet. Use your notes or paste a paper instead.</p>
                : classroom.state === 'disconnected' ? <p className="small" style={{ margin: 0 }}><Link href="/classroom">Connect Google Classroom</Link> to quiz from your tutorials and assignments.</p>
                : classroom.state === 'error' ? <p className="small" role="alert" style={{ margin: 0 }}>Google Classroom couldn&apos;t be read just now. <button type="button" className="btn btn-ghost btn-sm" onClick={() => setClassroom({ state: 'idle' })}>Try again</button></p>
                : courses.length === 0 ? <p className="small muted" style={{ margin: 0 }}>No active classes in your Google Classroom.</p>
                : (
                  <>
                    <label className="field"><span>Class</span>
                      <select className="input" value={courseId} onChange={e => setCourseId(e.target.value)}>
                        {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </label>
                    {material.state === 'loading' || material.state === 'idle' ? <p className="small muted" style={{ margin: 0 }}>Reading what your teacher posted…</p>
                      : material.state === 'error' ? <p className="small" role="alert" style={{ margin: 0 }}>This class couldn&apos;t be read just now.</p>
                      : items.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Nothing posted in this class yet.</p>
                      : (
                        <>
                          <p className="small muted" style={{ margin: 0 }}>Ticked: the tutorials, sheets and papers we found.{real.length ? ` ${real.length} real question${real.length === 1 ? '' : 's'} in them.` : ''}</p>
                          <ul className="list quiz-posts">
                            {items.slice(0, 25).map(item => {
                              const count = item.text.trim() ? extractQuestions(item.text).length : 0;
                              return (
                                <li key={item.id} className="list-item">
                                  <label className="row" style={{ gap: 10, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                                    <input type="checkbox" checked={chosen.has(item.id)} onChange={() => toggle(item.id)} disabled={!item.text.trim()} style={{ marginTop: 4 }} />
                                    <span className="list-item-body">
                                      <span className="list-item-title truncate">{item.title}</span>
                                      <span className="list-item-meta">
                                        {item.kind === 'work' ? 'Assignment' : item.kind === 'material' ? 'Material' : 'Announcement'}
                                        {item.text.trim() ? ` · ${count ? `${count} numbered question${count === 1 ? '' : 's'}` : 'text, no numbered questions'}` : ' · files only'}
                                      </span>
                                      {item.attachments.length > 0 && (
                                        <span className="list-item-meta">Files: {item.attachments.map((a, i) => <span key={a.link}>{i > 0 ? ', ' : ''}<a href={a.link} target="_blank" rel="noopener noreferrer">{a.title}</a></span>)}</span>
                                      )}
                                    </span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                          <p className="tiny muted" style={{ margin: 0 }}>
                            Files on Drive (PDFs, slides) can&apos;t be read here: open one, copy its questions and use Past paper or tutorial.
                            {!materialsReadable && <> Posted materials need one more permission: <Link href="/classroom">reconnect Google Classroom</Link> once.</>}
                          </p>
                        </>
                      )}
                  </>
                )}
            </div>
          )}

          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            {(source === 'notes' || text.trim().length >= 40) && (
              <button type="button" className="btn btn-brand btn-sm" onClick={startQuiz} disabled={busy || text.trim().length < 40}>{busy ? 'Making questions…' : 'Quiz me'}</button>
            )}
            {real.length > 0 && (
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setPhase({ step: 'practice', questions: real, index: 0, revise: [] })}>
                Practise the real questions ({real.length})
              </button>
            )}
            {source !== 'classroom' && (
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                <FileUp size={15} aria-hidden="true" /> Upload a .txt or .md
                <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            )}
          </div>
          {note && <p className="small" role="alert" style={{ margin: 0 }}>{note}</p>}
          <p className="tiny muted" style={{ margin: 0 }}>What you paste stays in this browser{' '}and is only sent out to write questions when an AI model is set up for the site. Anything you get wrong becomes flashcards under Focus.</p>
        </>
      )}

      {phase.step === 'quiz' && (() => {
        const q = phase.questions[phase.index];
        return (
          <div className="stack stack-sm">
            <p className="small muted" style={{ margin: 0 }}>Question {phase.index + 1} of {phase.questions.length}{phase.source === 'ai' ? ' · written by AI from your material' : ' · from your material'}</p>
            <p className="strong" style={{ margin: 0 }}>{q.prompt}</p>
            <div className="quiz-options" role="group" aria-label="Answers">
              {q.options.map((option, i) => {
                const state = phase.picked === null ? '' : i === q.answer ? ' is-right' : i === phase.picked ? ' is-wrong' : '';
                return <button key={option} type="button" className={`quiz-option${state}`} onClick={() => pick(i)} disabled={phase.picked !== null} aria-pressed={phase.picked === i}>{option}</button>;
              })}
            </div>
            {phase.picked !== null && (
              <>
                <p className="small inline-icons" role="status" style={{ margin: 0 }}>
                  {phase.picked === q.answer
                    ? <><CheckCircle2 size={15} aria-hidden="true" className="text-success" /> <strong>Right.</strong></>
                    : <><XCircle size={15} aria-hidden="true" /> <strong>The answer is {q.options[q.answer]}.</strong></>}{' '}{q.why}
                </p>
                <button type="button" className="btn btn-brand btn-sm" style={{ justifySelf: 'start' }} onClick={nextQuiz}>{phase.index + 1 < phase.questions.length ? 'Next question' : 'See my score'}</button>
              </>
            )}
          </div>
        );
      })()}

      {phase.step === 'practice' && (() => {
        const q = phase.questions[phase.index];
        return (
          <div className="stack stack-sm">
            <p className="small muted" style={{ margin: 0 }}>
              Question {phase.index + 1} of {phase.questions.length} · {q.link ? <a href={q.link} target="_blank" rel="noopener noreferrer">{q.source}</a> : q.source}
            </p>
            <p className="quiz-real">{q.text}</p>
            <p className="small muted" style={{ margin: 0 }}>Solve it on paper first, then be honest.</p>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => mark(true)}>I can solve it</button>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => mark(false)}>Revise this</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => hint(q)}><Lightbulb size={15} aria-hidden="true" /> Hint from Topper</button>
            </div>
          </div>
        );
      })()}

      {phase.step === 'done' && (
        <div className="stack stack-sm">
          <p className="strong" style={{ margin: 0 }}>{phase.practice ? `You can solve ${phase.right} of ${phase.total}.` : `${phase.right} of ${phase.total} right.`}</p>
          <p className="small" style={{ margin: 0 }}>
            {phase.missed === 0 ? 'Nothing to review: you know this.' : `The ${phase.missed} to revise ${phase.missed === 1 ? 'is' : 'are'} now flashcards in the deck “${deck}”, ready to review. Get one right and it comes back less often.`}
          </p>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setPhase({ step: 'pick' })}><RotateCcw size={15} aria-hidden="true" /> Quiz me again</button>
            {phase.missed > 0 && <a className="btn btn-ghost btn-sm" href="/exams?tab=focus">Review flashcards</a>}
          </div>
        </div>
      )}
    </section>
  );
}
