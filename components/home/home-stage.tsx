'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowUp, ChevronsRight, Moon, Sparkles, Sun, SunMoon } from 'lucide-react';
import { OwlFigure, type Mood } from '@/components/assistant/topper-pet';
import { ASK_TOPPER_EVENT } from '@/lib/site/events';
import { GetAndroidApp } from '@/components/shell/app-install';
import { useTodayLine } from '@/components/home/today-hero';
import { useNextCountdown } from '@/components/home/use-countdown';
import { useNow } from '@/components/timetable/use-timetable';
import { festivalOn, istYmd, type FestivalLook } from '@/lib/calendar/festivals.mjs';
import { mealNow, mealsFor, MEAL_LABEL, type MessMenuBody } from '@/lib/mess/mess.mjs';
import { useWorldPrefs, type WorldPrefs } from '@/lib/world/world-prefs';

type Menus = Array<{ mess: string; menu: MessMenuBody }> | null;
type Line = { id: string; headline: string; sub: string | null };

const ask = (prompt: string) => window.dispatchEvent(new CustomEvent(ASK_TOPPER_EVENT, { detail: { prompt } }));
const t12 = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const REACTIONS: Mood[] = ['cheer', 'dance', 'wave', 'look'];
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SKY_OPTIONS: Array<{ value: WorldPrefs['sky']; label: string; icon: typeof Sun }> = [
  { value: 'live', label: 'Live', icon: SunMoon },
  { value: 'day', label: 'Sun', icon: Sun },
  { value: 'night', label: 'Moon', icon: Moon },
];
const FESTIVAL_OPTIONS: Array<{ value: WorldPrefs['festival']; label: string }> = [
  { value: 'auto', label: 'Calendar' },
  { value: 'diwali', label: 'Diwali' },
  { value: 'holi', label: 'Holi' },
  { value: 'eid', label: 'Eid' },
  { value: 'lights', label: 'Lights' },
  { value: 'tricolour', label: 'Tricolour' },
  { value: 'none', label: 'Off' },
];
const FESTIVAL_TAGLINE: Record<FestivalLook, string> = {
  diwali: 'Diwali lights & fireworks',
  holi: 'Holi colours in the square',
  eid: 'Eid crescent lanterns',
  lights: 'Festive wall lights',
  tricolour: 'Tricolour bunting',
};

function useIstToday() {
  return useSyncExternalStore(() => () => {}, () => istYmd(), () => null);
}

/** The lines Topper takes turns saying, all worked out from the student's own data. */
function useLines(menus: Menus): Line[] {
  const now = useNow();
  const today = useTodayLine();
  const countdown = useNextCountdown(now);
  const lines: Line[] = [];
  if (today) lines.push({ id: 'today', ...today });
  if (countdown) {
    const when = countdown.days === 0 ? (countdown.hours <= 1 ? 'within the hour' : `in ${countdown.hours} hours`) : countdown.days === 1 ? 'tomorrow' : `in ${countdown.days} days`;
    lines.push({ id: 'count', headline: `${countdown.label} ${when}.`, sub: countdown.kind === 'exam' ? 'Want a quick revision plan? Ask me.' : 'Plan your trip home early.' });
  }
  const first = menus?.[0];
  if (now && first) {
    const at = mealNow(first.menu, now);
    const meal = at.current?.meal ?? at.next?.meal;
    if (meal) {
      const day = at.current ? at.day : at.next!.day;
      const items = mealsFor(first.menu, day)?.[meal] ?? [];
      const head = at.current ? `${MEAL_LABEL[meal]} is on till ${t12(at.current.end)}.` : `${MEAL_LABEL[meal]} ${at.next!.dayOffset ? 'tomorrow ' : ''}at ${t12(at.next!.start)}.`;
      lines.push({ id: 'meal', headline: head, sub: items.length ? items.slice(0, 4).join(', ') : null });
    }
  }
  return lines;
}

/**
 * The launch screen: one view, no scrolling. Topper looks at your pointer,
 * takes turns saying what matters now (swipe the bubble for the next one),
 * reacts when tapped or left alone, and the bar slides open your day.
 */
export function HomeStage({ title, lead, menus }: { title: string; lead: string; menus: Menus }) {
  const lines = useLines(menus);
  const [prefs, setPrefs] = useWorldPrefs();
  const todayYmd = useIstToday();
  const activeCalendarFestival = todayYmd ? festivalOn(todayYmd) : null;
  const activeFestivalLook: FestivalLook | null =
    prefs.festival === 'auto'
      ? (activeCalendarFestival?.look ?? null)
      : prefs.festival === 'none'
        ? null
        : prefs.festival;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mood, setMood] = useState<Mood>('wave');
  const [text, setText] = useState('');
  const owlRef = useRef<HTMLButtonElement | null>(null);
  const swipe = useRef<number | null>(null);
  const count = lines.length;
  const shown = count ? lines[index % count] : null;

  const react = useCallback((next?: Mood) => {
    setMood(next ?? REACTIONS[Math.floor(Math.random() * REACTIONS.length)]);
  }, []);

  // A reaction plays once, then Topper goes back to idling.
  useEffect(() => {
    if (mood === 'idle') return;
    const back = window.setTimeout(() => setMood('idle'), mood === 'dance' ? 2600 : 1600);
    return () => window.clearTimeout(back);
  }, [mood]);

  // Take turns: a new line every 6 seconds, unless the student is reading (hover or focus).
  useEffect(() => {
    if (paused || count < 2 || reduced()) return;
    const timer = window.setInterval(() => setIndex(i => i + 1), 6000);
    return () => window.clearInterval(timer);
  }, [paused, count]);

  // Never sitting idle: after 9 quiet seconds Topper does something.
  useEffect(() => {
    if (reduced()) return;
    let quiet: number;
    const arm = () => { window.clearTimeout(quiet); quiet = window.setTimeout(() => react(), 9000); };
    arm();
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach(e => window.addEventListener(e, arm, { passive: true }));
    return () => { window.clearTimeout(quiet); events.forEach(e => window.removeEventListener(e, arm)); };
  }, [react, mood]);

  // Eyes follow the pointer.
  useEffect(() => {
    if (reduced()) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const owl = owlRef.current;
        if (!owl) return;
        const box = owl.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height * 0.45);
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 260);
        owl.style.setProperty('--look-x', `${((dx / dist) * 2.6 * reach).toFixed(2)}px`);
        owl.style.setProperty('--look-y', `${((dy / dist) * 2.2 * reach).toFixed(2)}px`);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('pointermove', onMove); };
  }, []);

  const step = (by: number) => { if (count) setIndex(i => (i + by + count) % count); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const prompt = text.trim();
    if (!prompt) return;
    ask(prompt);
    setText('');
    react('think');
  };

  return (
    <section className="launch-stage" data-festival={activeFestivalLook ?? undefined} aria-labelledby="hero-title">
      <span className="stage-word" aria-hidden="true">Toppers</span>
      <div className="stage-atmosphere" role="region" aria-label="Sky and festival season controls">
        <div className="stage-atmo-group" role="group" aria-label="Sky time of day">
          {SKY_OPTIONS.map(opt => {
            const Icon = opt.icon;
            const active = prefs.sky === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                className={`stage-atmo-pill${active ? ' is-active' : ''}`}
                onClick={() => setPrefs({ ...prefs, sky: opt.value })}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
        <div className="stage-atmo-group stage-atmo-festivals" role="group" aria-label="Festival season">
          <span className="stage-atmo-label"><Sparkles size={12} aria-hidden="true" /> Season:</span>
          {FESTIVAL_OPTIONS.map(opt => {
            const active = prefs.festival === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                className={`stage-atmo-pill${active ? ' is-active' : ''}`}
                onClick={() => setPrefs({ ...prefs, festival: opt.value })}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {activeFestivalLook && (
          <span className="stage-festival-badge">
            {activeCalendarFestival && prefs.festival === 'auto'
              ? activeCalendarFestival.greeting
              : FESTIVAL_TAGLINE[activeFestivalLook]}
          </span>
        )}
      </div>
      <div className="stage-copy">
        <h1 id="hero-title" className="stage-title">{title}</h1>
        <p className="stage-lead">{lead}</p>
        <div className="stage-get-app"><GetAndroidApp compact /></div>
      </div>

      <div className="stage-owl" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <div
          className="stage-bubble"
          role="status"
          aria-live="polite"
          onPointerDown={e => { swipe.current = e.clientX; }}
          onPointerUp={e => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 36) step(e.clientX < swipe.current ? 1 : -1); swipe.current = null; }}
        >
          {shown ? <p key={shown.id} className="stage-line"><strong>{shown.headline}</strong>{shown.sub && <span>{shown.sub}</span>}</p> : <p className="stage-line"><strong>&nbsp;</strong></p>}
        </div>
        {count > 1 && (
          <div className="stage-dots" role="group" aria-label="What Topper says">
            {lines.map((line, i) => (
              <button key={line.id} type="button" className={`stage-dot${i === index % count ? ' is-active' : ''}`} aria-label={`Line ${i + 1} of ${count}`} aria-pressed={i === index % count} onClick={() => setIndex(i)} />
            ))}
          </div>
        )}
        <button
          ref={owlRef}
          type="button"
          className="topper-button stage-owl-btn"
          data-mood={mood}
          onClick={() => { react(); step(1); }}
          onDoubleClick={() => ask('What should I do today?')}
          aria-label="Topper. Tap for the next tip, double-tap to ask what to do today"
        >
          <OwlFigure mood={mood} />
        </button>
      </div>

      <form className="ask-bar" onSubmit={submit} role="search" aria-label="Ask Topper">
        <label htmlFor="home-ask" className="sr-only">Ask Topper anything</label>
        <input id="home-ask" value={text} onChange={e => setText(e.target.value)} onFocus={() => react('look')} placeholder="Ask Topper: attendance, exams, rooms, the mess…" autoComplete="off" maxLength={300} />
        <button type="submit" className="ask-send" aria-label="Ask" disabled={!text.trim()}><ArrowUp size={18} aria-hidden="true" /></button>
      </form>

      <SlideToOpen href="/dashboard" label="Slide to open your day" onOpen={() => react('cheer')} />
    </section>
  );
}

/** A slide-to-open bar. Drag the knob to the end, tap it, or press it (Enter, Space or the right arrow) to open. */
function SlideToOpen({ href, label, onOpen }: { href: string; label: string; onOpen: () => void }) {
  const router = useRouter();
  const track = useRef<HTMLDivElement | null>(null);
  const grab = useRef<{ from: number; max: number } | null>(null);
  const [x, setX] = useState(0);
  const [max, setMax] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => { router.prefetch(href); }, [router, href]);

  const open = () => {
    if (done) return;
    const end = track.current ? track.current.clientWidth - 60 : 0;
    setDone(true);
    setMax(Math.max(1, end));
    setX(end);
    onOpen();
    window.setTimeout(() => router.push(href), reduced() ? 0 : 280);
  };
  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!track.current || done) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const end = Math.max(1, track.current.clientWidth - 60);
    grab.current = { from: event.clientX - x, max: end };
    setMax(end);
    setDragging(true);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const g = grab.current;
    if (!g) return;
    setX(Math.max(0, Math.min(g.max, event.clientX - g.from)));
  };
  const up = () => {
    const g = grab.current;
    if (!g) return;
    grab.current = null;
    setDragging(false);
    if (x > g.max * 0.8 || x < 6) open(); // past 80%, or a plain tap
    else setX(0);
  };
  const progress = Math.min(1, x / max);

  return (
    <div ref={track} className={`slide-open${done ? ' is-done' : ''}${dragging ? ' is-dragging' : ''}`}>
      <span className="slide-open-label" style={{ opacity: 1 - progress }} aria-hidden="true">{label}</span>
      <span className="slide-open-fill" style={{ width: x + 56 }} aria-hidden="true" />
      <button
        type="button"
        className="slide-open-knob"
        style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { grab.current = null; setDragging(false); setX(0); }}
        onKeyDown={(event: ReactKeyboardEvent<HTMLButtonElement>) => { if (event.key === 'ArrowRight') { event.preventDefault(); open(); } }}
        onClick={e => { if (e.detail === 0) open(); }}
        aria-label={label.replace('Slide to', 'Open')}
      >
        <ChevronsRight size={24} aria-hidden="true" />
      </button>
    </div>
  );
}
