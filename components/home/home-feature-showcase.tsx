'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, BriefcaseBusiness, CalendarDays, GraduationCap, Landmark } from 'lucide-react';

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
const ORBIT_SPEED_RAD_PER_SEC = 0.26;

function wrapIndex(index: number) {
  return ((index % COUNT) + COUNT) % COUNT;
}

function shortestDeltaRad(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function HomeFeatureShowcase() {
  const [active, setActive] = useState(0);
  const startX = useRef<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const pointerActiveRef = useRef(false);
  const pointerNormXRef = useRef(0);
  const manualTargetAngleRef = useRef<number | null>(null);
  const angleRef = useRef(0);
  const activeRef = useRef(0);

  const jumpTo = useCallback((index: number) => {
    const next = wrapIndex(index);
    activeRef.current = next;
    setActive(next);
    manualTargetAngleRef.current = -next * STEP_RAD;
  }, []);

  const move = useCallback(
    (direction: number) => {
      jumpTo(activeRef.current + direction);
    },
    [jumpTo],
  );

  // Smooth GPU-accelerated 3D circular revolution when idle, cursor-steered on hover.
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const layoutCards = (orbitAngle: number, pointerX: number, hovering: boolean) => {
      const stageWidth = stageRef.current?.clientWidth || 1040;
      const isCompact = stageWidth < 680;
      const radiusX = isCompact ? Math.max(stageWidth * 0.78, 285) : Math.min(stageWidth * 0.44, 465);
      const radiusZ = isCompact ? 180 : 270;

      let bestIdx = 0;
      let bestCos = -2;

      for (let i = 0; i < COUNT; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const theta = i * STEP_RAD + orbitAngle;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        if (cosT > bestCos) {
          bestCos = cosT;
          bestIdx = i;
        }

        const depthNorm = (cosT + 1) / 2; // 0 (back) .. 1 (front)
        const x = sinT * radiusX;
        const z = (cosT - 1) * radiusZ;
        const scale = (isCompact ? 0.74 : 0.78) + (isCompact ? 0.26 : 0.24) * depthNorm;
        const rotateY = -sinT * (isCompact ? 22 : 26) + (hovering && cosT > 0.6 ? pointerX * 4 : 0);
        const opacity = isCompact
          ? (cosT <= 0.2 ? 0 : Math.pow(Math.max(0, (cosT - 0.2) / 0.8), 1.8))
          : (cosT < -0.35 ? 0.16 : 0.24 + 0.76 * Math.pow(depthNorm, 1.35));

        el.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) scale(${scale.toFixed(4)}) rotateY(${rotateY.toFixed(2)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.visibility = opacity < 0.02 ? 'hidden' : 'visible';
        el.style.pointerEvents = isCompact && cosT < 0.45 ? 'none' : 'auto';
        el.style.zIndex = String(Math.round(10 + depthNorm * 20));
        // Written only on a change: styles depend on it, so every write is a restyle.
        const front = cosT > 0.75 ? 'true' : 'false';
        if (el.dataset.front !== front) el.dataset.front = front;
      }

      if (bestIdx !== activeRef.current) {
        activeRef.current = bestIdx;
        setActive(bestIdx);
      }
    };

    if (reduced) {
      layoutCards(0, 0, false);
      return;
    }

    let lastStepAt = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const stageWidth = stageRef.current?.clientWidth || 1040;
      const isCompact = stageWidth < 680;

      if (manualTargetAngleRef.current !== null) {
        const diff = shortestDeltaRad(angleRef.current, manualTargetAngleRef.current);
        angleRef.current += diff * Math.min(1, dt * 8.5);
        if (Math.abs(diff) < 0.004) {
          angleRef.current = manualTargetAngleRef.current;
          manualTargetAngleRef.current = null;
          lastStepAt = now;
        }
      } else if (pointerActiveRef.current && !isCompact) {
        // Cursor steers smoothly across the circular orbit without harsh snapping.
        const steerTarget = -pointerNormXRef.current * Math.PI * 0.9;
        const diff = shortestDeltaRad(angleRef.current, steerTarget);
        angleRef.current += diff * Math.min(1, dt * 5.2);
      } else if (isCompact) {
        // Hold active card centered on mobile and glide briskly between cards every 4.5s.
        const restAngle = -activeRef.current * STEP_RAD;
        const restDiff = shortestDeltaRad(angleRef.current, restAngle);
        if (Math.abs(restDiff) > 0.004) {
          angleRef.current += restDiff * Math.min(1, dt * 8.5);
        } else if (now - lastStepAt > 4500) {
          const next = wrapIndex(activeRef.current + 1);
          activeRef.current = next;
          setActive(next);
          manualTargetAngleRef.current = -next * STEP_RAD;
          lastStepAt = now;
        }
      } else {
        angleRef.current -= ORBIT_SPEED_RAD_PER_SEC * dt;
      }

      layoutCards(angleRef.current, pointerNormXRef.current, pointerActiveRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    // The cards sit below the fold: they turn only while someone can see them.
    layoutCards(angleRef.current, 0, false);
    const sight = new IntersectionObserver(entries => {
      const seen = entries[entries.length - 1].isIntersecting;
      if (seen && !rafId) {
        lastTime = performance.now();
        lastStepAt = lastTime;
        rafId = window.requestAnimationFrame(tick);
      } else if (!seen && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { rootMargin: '80px' });
    if (stageRef.current) sight.observe(stageRef.current);
    return () => {
      sight.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        move(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        move(1);
      }
    };
    section.addEventListener('keydown', onKeyDown);
    return () => section.removeEventListener('keydown', onKeyDown);
  }, [move]);

  return (
    <>
      <section
        className="home-showcase container"
        aria-label="Workspace showcase"
        ref={sectionRef}
        tabIndex={0}
        onTouchStart={event => {
          startX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={event => {
          if (startX.current === null) return;
          const delta = (event.changedTouches[0]?.clientX ?? startX.current) - startX.current;
          if (Math.abs(delta) > 42) move(delta < 0 ? 1 : -1);
          startX.current = null;
        }}
      >
        <div className="home-section-heading">
          <div className="home-carousel-controls" aria-label="Feature navigation">
            <button type="button" className="home-carousel-arrow" onClick={() => move(-1)} aria-label="Previous feature"><ArrowLeft size={18} /></button>
            <span className="home-carousel-count"><strong>{String(active + 1).padStart(2, '0')}</strong> / {String(FEATURES.length).padStart(2, '0')}</span>
            <button type="button" className="home-carousel-arrow" onClick={() => move(1)} aria-label="Next feature"><ArrowRight size={18} /></button>
          </div>
        </div>

        <div
          ref={stageRef}
          className="home-coverflow"
          aria-roledescription="carousel"
          aria-label="JIIT Toppers features"
          onPointerEnter={() => {
            pointerActiveRef.current = true;
            manualTargetAngleRef.current = null;
          }}
          onPointerMove={event => {
            if (event.pointerType === 'touch') return;
            const rect = stageRef.current?.getBoundingClientRect();
            if (!rect || rect.width === 0) return;
            pointerActiveRef.current = true;
            manualTargetAngleRef.current = null;
            const norm = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            pointerNormXRef.current = Math.max(-1, Math.min(1, norm));
          }}
          onPointerLeave={() => {
            pointerActiveRef.current = false;
          }}
        >
          {FEATURES.map((feature, index) => {
            const isFront = active === index;
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                ref={node => {
                  cardRefs.current[index] = node;
                }}
                className={`home-feature-card home-feature-card-orbit tone-${feature.tone}`}
                data-front={isFront ? 'true' : 'false'}
                onClick={() => {
                  if (!isFront) jumpTo(index);
                }}
              >
                <div className="home-feature-card-top">
                  <span className="home-feature-icon"><Icon size={24} strokeWidth={1.8} /></span>
                  <span className="home-feature-index">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <div className="home-feature-art" aria-hidden="true">
                  <span className="home-feature-orbit orbit-one" />
                  <span className="home-feature-orbit orbit-two" />
                  <span className="home-feature-art-core"><Icon size={54} strokeWidth={1.25} /></span>
                </div>
                <div className="home-feature-copy">
                  <span className="home-feature-eyebrow">{feature.eyebrow}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <Link href={feature.href} className="home-feature-link">
                    {feature.action}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="home-carousel-pagination" role="group" aria-label="Choose a feature">
          {FEATURES.map((feature, index) => (
            <button
              key={feature.title}
              type="button"
              onClick={() => jumpTo(index)}
              aria-label={`Show ${feature.title}`}
              aria-pressed={active === index}
              className={active === index ? 'is-active' : ''}
            />
          ))}
        </div>
        <p className="home-carousel-hint">Hover to steer by cursor · Auto-revolves in 3D when idle · Click any card or use arrows</p>
      </section>
    </>
  );
}
