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

function wrap(index: number) {
  return (index + FEATURES.length) % FEATURES.length;
}

export function HomeFeatureShowcase() {
  const [active, setActive] = useState(0);
  const startX = useRef<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const move = useCallback((direction: number) => {
    setActive(current => wrap(current + direction));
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
      <section className="home-showcase container" aria-labelledby="showcase-title" ref={sectionRef} tabIndex={0}
        onTouchStart={event => { startX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={event => {
          if (startX.current === null) return;
          const delta = (event.changedTouches[0]?.clientX ?? startX.current) - startX.current;
          if (Math.abs(delta) > 42) move(delta < 0 ? 1 : -1);
          startX.current = null;
        }}>
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">One workspace. Every semester.</span>
            <h2 id="showcase-title">Everything you need to <span>stay ahead.</span></h2>
            <p>Move through the spaces that make your JIIT life a little simpler.</p>
          </div>
          <div className="home-carousel-controls" aria-label="Feature navigation">
            <button type="button" className="home-carousel-arrow" onClick={() => move(-1)} aria-label="Previous feature"><ArrowLeft size={18} /></button>
            <span className="home-carousel-count"><strong>{String(active + 1).padStart(2, '0')}</strong> / {String(FEATURES.length).padStart(2, '0')}</span>
            <button type="button" className="home-carousel-arrow" onClick={() => move(1)} aria-label="Next feature"><ArrowRight size={18} /></button>
          </div>
        </div>

        <div className="home-coverflow" aria-roledescription="carousel" aria-label="JIIT Toppers features">
          {FEATURES.map((feature, index) => {
            const raw = (index - active + FEATURES.length) % FEATURES.length;
            const offset = raw > FEATURES.length / 2 ? raw - FEATURES.length : raw;
            const visible = Math.abs(offset) <= 2;
            const Icon = feature.icon;
            return (
              <article key={feature.title} className={`home-feature-card tone-${feature.tone}`}
                data-position={offset} aria-hidden={!visible}
                style={{ '--card-offset': offset } as React.CSSProperties}>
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
                  <Link href={feature.href} tabIndex={offset === 0 ? 0 : -1} className="home-feature-link">{feature.action}<ArrowRight size={16} /></Link>
                </div>
              </article>
            );
          })}
        </div>
        <div className="home-carousel-pagination" role="group" aria-label="Choose a feature">
          {FEATURES.map((feature, index) => (
            <button key={feature.title} type="button" onClick={() => setActive(index)} aria-label={`Show ${feature.title}`}
              aria-pressed={active === index} className={active === index ? 'is-active' : ''} />
          ))}
        </div>
        <p className="home-carousel-hint">Use the arrows, swipe, or focus this section and press ← / →</p>
      </section>

      <section className="home-about" aria-labelledby="home-about-title">
        <div className="container home-about-grid">
          <div className="home-about-mark" aria-hidden="true"><span>JT</span><i /><i /><i /></div>
          <div className="home-about-copy">
            <span className="home-eyebrow">About JIIT Toppers</span>
            <h2 id="home-about-title">Made by students, <span>for the JIIT journey.</span></h2>
            <p>JIIT Toppers brings the everyday parts of college life into one thoughtful workspace—from checking your next class to planning grades, finding study material and keeping up with campus.</p>
            <p className="home-about-note">Independent and student-built. Not an official university portal.</p>
            <Link href="/contact" className="home-text-link">Meet the project team <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <section className="home-vision container" aria-labelledby="home-vision-title">
        <div className="home-vision-panel">
          <span className="home-eyebrow">Our vision</span>
          <h2 id="home-vision-title">Less time finding things.<br /><span>More time doing your best work.</span></h2>
          <p>A calmer, more connected campus experience—built around useful tools, transparent information and students helping students.</p>
          <Link href="/dashboard" className="btn btn-primary">Explore your workspace <ArrowRight size={16} /></Link>
          <span className="home-vision-orbit" aria-hidden="true" />
        </div>
      </section>
    </>
  );
}
