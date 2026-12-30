'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, BriefcaseBusiness, CalendarDays, GraduationCap, Landmark, Pause, Play } from 'lucide-react';
import { Gear } from '@/components/ui/gear';
import { springStep } from '@/lib/ui/gear.mjs';

const FEATURES = [
  {
    eyebrow: 'Your college day',
    title: 'My JIIT',
    description: 'Keep attendance, results, datesheets and your everyday campus essentials together.',
    href: '/portal',
    action: 'Open My JIIT',
    icon: Landmark,
    tone: 'blue',
  },
  {
    eyebrow: 'Stay on track',
    title: 'Academics',
    description: 'Understand your attendance, plan grades and calculate the SGPA you are aiming for.',
    href: '/academics',
    action: 'Explore academics',
    icon: GraduationCap,
    tone: 'amber',
  },
  {
    eyebrow: 'Learn together',
    title: 'Study Vault',
    description: 'Find notes, previous-year questions and shared resources from the JIIT community.',
    href: '/vault',
    action: 'Browse resources',
    icon: BookOpen,
    tone: 'violet',
  },
  {
    eyebrow: 'Beyond the classroom',
    title: 'Campus life',
    description: 'Discover events, hackathons, rooms, clubs and the things happening around campus.',
    href: '/campus',
    action: 'Explore campus',
    icon: CalendarDays,
    tone: 'rose',
  },
  {
    eyebrow: 'Build what comes next',
    title: 'Careers',
    description: 'Explore placement insights, opportunities and practical preparation resources.',
    href: '/careers',
    action: 'Explore careers',
    icon: BriefcaseBusiness,
    tone: 'green',
  },
] as const;

const COUNT = FEATURES.length;
const STEP_RAD = (Math.PI * 2) / COUNT;
const HOLD_MS = 6000;

const wrapIndex = (index: number) => ((index % COUNT) + COUNT) % COUNT;
const shortestDeltaRad = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const STILL = '(prefers-reduced-motion: reduce), (max-width: 720px)';
const watchStill = (changed: () => void) => {
  const query = window.matchMedia(STILL);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/**
 * The places in the app as a ring of cards. The front card rests long enough to
 * read, then the ring turns by one, on a brass wheel that turns with it. It draws frames only while turning, and
 * rests when pointed at, focused, paused, off screen or in a hidden tab.
 */
export function HomeFeatureShowcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [resting, setResting] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const still = useSyncExternalStore(watchStill, () => window.matchMedia(STILL).matches, () => false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const startX = useRef<number | null>(null);
  const wheelRef = useRef<HTMLSpanElement | null>(null);
  const angle = useRef(0);
  const speed = useRef(0);

  const move = useCallback((by: number) => setActive(i => wrapIndex(i + by)), []);

  const layout = useCallback(() => {
    const width = stageRef.current?.clientWidth || 1040;
    const compact = width < 680;
    const radiusX = compact ? Math.max(width * 0.78, 285) : Math.min(width * 0.4, 430);
    const radiusZ = compact ? 180 : 250;
    if (wheelRef.current) wheelRef.current.style.transform = `rotateX(76deg) rotateZ(${((-angle.current * 180) / Math.PI).toFixed(2)}deg)`;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const theta = i * STEP_RAD + angle.current;
      const cos = Math.cos(theta);
      const near = (cos + 1) / 2; // 0 at the back, 1 at the front
      // Cards beside the front one stay solid, so they can be read; only the back of the ring fades out.
      const opacity = Math.max(0, Math.min(1, compact ? (cos - 0.35) / 0.55 : (cos + 0.25) / 0.45));
      card.style.transform = `translate3d(${(Math.sin(theta) * radiusX).toFixed(1)}px, 0, ${((cos - 1) * radiusZ).toFixed(1)}px) scale(${(0.8 + 0.2 * near).toFixed(3)}) rotateY(${(-Math.sin(theta) * 20).toFixed(1)}deg)`;
      card.style.opacity = opacity.toFixed(2);
      card.style.visibility = opacity < 0.02 ? 'hidden' : 'visible';
      card.style.zIndex = String(Math.round(10 + near * 20));
    });
  }, []);

  // Turn the ring to the chosen card, then stop drawing.
  useEffect(() => {
    const target = -active * STEP_RAD;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = springStep(-shortestDeltaRad(angle.current, target), speed.current, (now - last) / 1000, 60, 11);
      const done = still || (Math.abs(next.offset) < 0.003 && Math.abs(next.speed) < 0.02);
      angle.current = done ? target : target + next.offset;
      speed.current = done ? 0 : next.speed;
      last = now;
      layout();
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, still, layout]);

  useEffect(() => {
    if (!stageRef.current || !sectionRef.current) return;
    const size = new ResizeObserver(layout);
    size.observe(stageRef.current);
    const seen = new IntersectionObserver(entries => setOnScreen(entries.some(e => e.isIntersecting)), { threshold: 0.35 });
    seen.observe(sectionRef.current);
    return () => { size.disconnect(); seen.disconnect(); };
  }, [layout]);

  const playing = onScreen && !paused && !resting && !still;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => { if (!document.hidden) move(1); }, HOLD_MS);
    return () => window.clearInterval(timer);
  }, [playing, active, move]);

  return (
    <section
      className="home-showcase container"
      aria-labelledby="home-showcase-title"
      ref={sectionRef}
      onPointerEnter={event => { if (event.pointerType !== 'touch') setResting(true); }}
      onPointerLeave={() => setResting(false)}
      onFocus={() => setResting(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setResting(false); }}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }}
      onTouchStart={event => { startX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={event => {
        if (startX.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? startX.current) - startX.current;
        if (Math.abs(delta) > 42) move(delta < 0 ? 1 : -1);
        startX.current = null;
      }}
    >
      <div className="home-section-heading">
        <button type="button" className="home-carousel-arrow" onClick={() => move(-1)} aria-label="Previous place"><ArrowLeft size={18} aria-hidden="true" /></button>
        <h2 id="home-showcase-title">Explore the fort</h2>
        <button type="button" className="home-carousel-arrow" onClick={() => move(1)} aria-label="Next place"><ArrowRight size={18} aria-hidden="true" /></button>
      </div>

      <div ref={stageRef} className="home-coverflow" role="group" aria-roledescription="carousel" aria-labelledby="home-showcase-title">
        <span ref={wheelRef} className="home-ring-wheel" aria-hidden="true"><Gear teeth={40} depth={4} hub={26} spokes={10} /></span>
        {FEATURES.map((feature, index) => {
          const front = active === index;
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              ref={node => { cardRefs.current[index] = node; }}
              className={`home-feature-card tone-${feature.tone}`}
              data-front={front}
              aria-hidden={!front}
              onClick={() => { if (!front) setActive(index); }}
            >
              <span className="home-feature-medal" aria-hidden="true"><Gear teeth={20} depth={6} /><Icon size={46} strokeWidth={1.4} /></span>
              <span className="home-feature-eyebrow">{feature.eyebrow}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <Link href={feature.href} className="btn btn-primary home-feature-link" tabIndex={front ? undefined : -1}>
                {feature.action}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>

      <div className="home-carousel-pagination" role="group" aria-label="Choose a place">
        {FEATURES.map((feature, index) => (
          <button key={feature.title} type="button" onClick={() => setActive(index)} aria-label={`Show ${feature.title}`} aria-pressed={active === index} className={active === index ? 'home-carousel-dot is-active' : 'home-carousel-dot'} />
        ))}
        {!still && (
          <button type="button" className="home-carousel-pause" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Turn the cards by themselves' : 'Stop the cards turning'}>
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
          </button>
        )}
      </div>
    </section>
  );
}
