'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  Send,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { Section } from './jt-navigation';
import { Reveal } from './reveal';
import { WebGLBackdrop } from './webgl-backdrop';
import { CountUp, Magnet, SplitText } from './motion-primitives';

type CardTone = 'cream' | 'apricot' | 'forest';

const coreFeatures: {
  eyebrow: string;
  title: string;
  description: string;
  metric: string;
  numericMetric?: { to: number; suffix: string };
  metricLabel: string;
  ctaLabel: string;
  icon: typeof BookOpen;
  tone: CardTone;
  target: Section;
}[] = [
  {
    eyebrow: 'ACADEMIC RESOURCES',
    title: 'Study Vault & PYQs',
    description: 'Access PYQJIIT archives and save verified HTTPS study references by subject and semester.',
    metric: 'PYQs',
    metricLabel: 'Verified archive & tracker',
    ctaLabel: 'Open Vault',
    icon: BookOpen,
    tone: 'cream',
    target: 'resources',
  },
  {
    eyebrow: 'STUDY & EXAM PREP',
    title: 'Exam & Study Planner',
    description: 'Organize T1/T2/T3 exam dates, rooms, and revision tasks with one-click .ICS export.',
    metric: '.ICS',
    metricLabel: 'Calendar-ready schedules',
    ctaLabel: 'Plan Exams',
    icon: CalendarDays,
    tone: 'apricot',
    target: 'exams',
  },
  {
    eyebrow: 'PRODUCTIVITY & GROWTH',
    title: 'Academic Calculators',
    description: 'Model SGPA, CGPA, and 75% attendance scenarios with instant buffer forecasting.',
    metric: '75%+',
    numericMetric: { to: 75, suffix: '%+' },
    metricLabel: 'Attendance & GPA engine',
    ctaLabel: 'Forecast GPA',
    icon: Calculator,
    tone: 'forest',
    target: 'academics',
  },
];

const marqueeItems = [
  'SGPA & CGPA ESTIMATOR',
  '75% ATTENDANCE FORECAST',
  'PYQJIIT ARCHIVE',
  'ICS EXAM EXPORT',
  'SECTOR 62 & SECTOR 128',
  'REVIEWABLE CSV IMPORT',
  'PERSONAL STUDY TRACKER',
  'OFFICIAL JIIT SOURCES',
];

type CarouselItem = {
  title: string;
  subtitle: string;
  tag: string;
  target: Section;
  surface: 'obsidian' | 'gold' | 'cream' | 'beige' | 'charcoal';
  icon: typeof BookOpen;
};

const carouselTabs: Record<'academics' | 'campus', CarouselItem[]> = {
  academics: [
    {
      title: 'Study Vault',
      subtitle: 'PYQJIIT papers & personal references',
      tag: 'Resources',
      target: 'resources',
      surface: 'obsidian',
      icon: BookOpen,
    },
    {
      title: 'Academic Tools',
      subtitle: 'SGPA, CGPA & 75% attendance planner',
      tag: 'Calculators',
      target: 'academics',
      surface: 'gold',
      icon: Calculator,
    },
    {
      title: 'Exam Center',
      subtitle: 'Study tasks & .ics calendar export',
      tag: 'Schedules',
      target: 'exams',
      surface: 'charcoal',
      icon: CalendarDays,
    },
    {
      title: 'Grade Records',
      subtitle: 'Private term history & CSV import',
      tag: 'Account',
      target: 'academics',
      surface: 'cream',
      icon: GraduationCap,
    },
    {
      title: 'Source Verification',
      subtitle: 'Direct links to official JIIT notices',
      tag: 'Trusted Links',
      target: 'resources',
      surface: 'beige',
      icon: ShieldCheck,
    },
  ],
  campus: [
    {
      title: 'Placement Archive',
      subtitle: 'Company prep, OAs & interview notes',
      tag: 'Career',
      target: 'placements',
      surface: 'obsidian',
      icon: BriefcaseBusiness,
    },
    {
      title: 'Verified Hackathons',
      subtitle: 'SIH, NCR & JIIT campus sprints',
      tag: 'Hackathons',
      target: 'hackathons',
      surface: 'gold',
      icon: Trophy,
    },
    {
      title: 'Campus Guide',
      subtitle: 'Sector 62 & Sector 128 utilities',
      tag: 'Campus',
      target: 'campus',
      surface: 'gold',
      icon: Building2,
    },
    {
      title: 'Student Community',
      subtitle: 'Team finder, discussions & clubs',
      tag: 'Community',
      target: 'community',
      surface: 'charcoal',
      icon: Users,
    },
    {
      title: 'Shuttle & Routes',
      subtitle: 'Verified campus transit & timings',
      tag: 'Transit',
      target: 'campus',
      surface: 'cream',
      icon: Compass,
    },
    {
      title: 'Study Vault',
      subtitle: 'Notes, papers & learning material',
      tag: 'Resources',
      target: 'resources',
      surface: 'beige',
      icon: BookOpen,
    },
  ],
};

function normalizeAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let a = ((rad % twoPi) + twoPi) % twoPi;
  if (a > Math.PI) a -= twoPi;
  return a;
}

const visionCards = [
  {
    icon: BookOpen,
    title: 'Academic Excellence',
    description: 'PYQ links, SGPA/CGPA planners, and attendance calculators in one place.',
    tone: 'cream',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Career Opportunities',
    description: 'Placements, OA preparation, and student interview experiences organized.',
    tone: 'beige',
  },
  {
    icon: Users,
    title: 'Student Community',
    description: 'Connecting JIIT students for hackathons, projects, and peer discussions.',
    tone: 'gold',
  },
  {
    icon: Building2,
    title: 'Campus Life',
    description: 'Sector 62 and Sector 128 utilities, study spaces, and verified notices.',
    tone: 'obsidian',
  },
] as const;

const commandPreviews = {
  attendance: {
    label: 'Attendance Forecast',
    value: '78.4%',
    note: 'Safe margin above 75% target — up to 2 classes buffer.',
    target: 'academics' as Section,
  },
  sgpa: {
    label: 'SGPA Estimator',
    value: '8.72',
    note: 'Credit-weighted calculation across your semester courses.',
    target: 'academics' as Section,
  },
  exams: {
    label: 'Exam Export',
    value: 'T3 · .ICS',
    note: 'Export exam dates, venues, and timings to Google or Apple Calendar.',
    target: 'exams' as Section,
  },
};

const faqs = [
  {
    question: 'Does JIIT Toppers ask for my JIIT WebKiosk password?',
    answer: 'Never. Sign-in uses a one-time email link via Supabase Auth, and calculators, study tasks, and exam planners work locally without institutional credentials.',
  },
  {
    question: 'Are the SGPA, CGPA, and attendance numbers official?',
    answer: 'No. They are personal planning estimates calculated from your own inputs or imported CSV rows, and are separate from official JIIT records.',
  },
  {
    question: 'Where do previous-year question papers (PYQs) come from?',
    answer: 'Study Vault links out to existing external archives like PYQJIIT and lets you save your own verified HTTPS references locally with full source visibility.',
  },
];

function handleTiltMove(event: MouseEvent<HTMLElement>) {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const rx = ((y / rect.height) - 0.5) * -7;
  const ry = ((x / rect.width) - 0.5) * 7;
  el.style.setProperty('--mx', `${x}px`);
  el.style.setProperty('--my', `${y}px`);
  el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
}

function handleTiltLeave(event: MouseEvent<HTMLElement>) {
  const el = event.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

function computeOrbitSlotStyle(
  idx: number,
  count: number,
  angle: number,
  stageWidth: number,
  isHovered: boolean,
): { transform: string; zIndex: number; filter: string } {
  const step = (Math.PI * 2) / count;
  const radiusX = Math.min(440, Math.max(105, (stageWidth - 220) * 0.5));
  const theta = normalizeAngle(angle + idx * step);
  const frontFactor = Math.cos(theta);
  const depthNorm = (frontFactor + 1) / 2;
  const translateX = Math.sin(theta) * radiusX;
  const translateY = (1 - depthNorm) * -42 + depthNorm * 16;
  const baseScale = 0.72 + depthNorm * 0.28;
  const scale = isHovered ? Math.max(baseScale, 0.96) + 0.04 : baseScale;
  const rotateY = -Math.sin(theta) * 26;
  const zIndex = isHovered ? 50 : Math.round(10 + depthNorm * 25);
  const brightness = isHovered ? 1 : 0.9 + depthNorm * 0.1;

  return {
    transform: `translate(-50%, -50%) translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0) perspective(1100px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
    zIndex,
    filter: `brightness(${brightness.toFixed(3)})`,
  };
}

export function JTHome({ onNavigate }: { onNavigate: (section: Section) => void }) {
  const [activeTab, setActiveTab] = useState<'academics' | 'campus'>('academics');
  const [frontIndex, setFrontIndex] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isCompactStage, setIsCompactStage] = useState(false);
  const [previewMode, setPreviewMode] = useState<keyof typeof commandPreviews>('attendance');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState('');
  const dragStartX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const stageWidthRef = useRef(960);
  const currentAngleRef = useRef(0);
  const targetAngleRef = useRef(0);
  const cursorHoverRef = useRef(false);
  const hoveredCardRef = useRef<number | null>(null);
  const cursorAnchorRef = useRef(0);
  const frontIndexRef = useRef(0);
  const totalRef = useRef(5);

  const items = carouselTabs[activeTab];
  const total = items.length;
  const angleStep = (Math.PI * 2) / total;
  const cursorSweep = Math.PI * 1.15;

  const paintCards = useCallback((angle: number) => {
    const count = totalRef.current;
    if (count <= 0) return;
    const step = (Math.PI * 2) / count;
    const width = stageWidthRef.current;
    const hovered = hoveredCardRef.current;

    for (let idx = 0; idx < count; idx += 1) {
      const slotEl = slotRefs.current[idx];
      if (!slotEl) continue;
      const { transform, zIndex, filter } = computeOrbitSlotStyle(
        idx,
        count,
        angle,
        width,
        hovered === idx,
      );
      slotEl.style.transform = transform;
      slotEl.style.zIndex = String(zIndex);
      slotEl.style.filter = filter;
    }

    const nextFront = ((Math.round(-angle / step) % count) + count) % count;
    if (nextFront !== frontIndexRef.current) {
      frontIndexRef.current = nextFront;
      setFrontIndex(nextFront);
    }
  }, []);

  const jumpToIndex = useCallback(
    (targetIdx: number) => {
      const desired = -targetIdx * angleStep;
      const delta = normalizeAngle(desired - targetAngleRef.current);
      targetAngleRef.current += delta;
      cursorAnchorRef.current = targetAngleRef.current;
    },
    [angleStep],
  );

  const prevSlide = useCallback(() => {
    targetAngleRef.current += angleStep;
    cursorAnchorRef.current = targetAngleRef.current;
  }, [angleStep]);

  const nextSlide = useCallback(() => {
    targetAngleRef.current -= angleStep;
    cursorAnchorRef.current = targetAngleRef.current;
  }, [angleStep]);

  useEffect(() => {
    totalRef.current = total;
    paintCards(currentAngleRef.current);
  }, [total, activeTab, hoveredIdx, paintCards]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const w = node.clientWidth || 960;
      stageWidthRef.current = w;
      setIsCompactStage(w < 560);
      paintCards(currentAngleRef.current);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [paintCards]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!cursorHoverRef.current && !prefersReduced) {
        targetAngleRef.current -= dt * 0.36;
      }

      const diff = targetAngleRef.current - currentAngleRef.current;
      if (Math.abs(diff) > 0.0003) {
        const smooth = 1 - Math.exp(-dt * 12);
        currentAngleRef.current += diff * smooth;
        paintCards(currentAngleRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paintCards]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / max)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleStageMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    const node = stageRef.current;
    cursorHoverRef.current = true;
    targetAngleRef.current = currentAngleRef.current;
    if (!node) {
      cursorAnchorRef.current = currentAngleRef.current;
      return;
    }
    const rect = node.getBoundingClientRect();
    const normX = rect.width > 0 ? ((event.clientX - rect.left) / rect.width) * 2 - 1 : 0;
    cursorAnchorRef.current = currentAngleRef.current + normX * cursorSweep;
  };

  const handleStageMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const node = stageRef.current;
    if (!node) return;
    if (!cursorHoverRef.current) {
      handleStageMouseEnter(event);
      return;
    }
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0) return;
    const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    targetAngleRef.current = cursorAnchorRef.current - normX * cursorSweep;
  };

  const handleStageMouseLeave = () => {
    cursorHoverRef.current = false;
    hoveredCardRef.current = null;
    dragStartX.current = null;
    setHoveredIdx(null);
  };

  const handlePointerDown = (clientX: number) => {
    dragStartX.current = clientX;
  };
  const handlePointerEnd = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta < 0) nextSlide();
      else prevSlide();
    }
  };

  const handleConnectSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
    setContactStatus(`Thank you, ${contactName.trim()}. Your note has been drafted locally for review—use the GitHub repository issues to submit public suggestions.`);
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  };

  const preview = commandPreviews[previewMode];

  return (
    <div className="jt-home jt-enter">
      <div className="jt-scroll-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${scrollProgress})` }} />
      </div>

      {/* 1. WebGL-backed Cream, Gold & Black Hero Stage */}
      <section className="jt-hero-stage" aria-labelledby="jt-hero-title">
        <WebGLBackdrop />
        <div className="jt-hero-centered">
          <span className="jt-kicker jt-kicker-pill">JIIT STUDENT WORKSPACE</span>
          <h1 id="jt-hero-title">
            <SplitText text="JIIT Toppers" />
          </h1>
          <p className="jt-hero-subtitle">
            Academics, study vaults, exam schedules, and campus utilities — crafted in one{' '}
            <span className="jt-editorial-em">calm workspace</span> around your semester.
          </p>

          <div className="jt-status-strip" aria-label="Workspace highlights">
            <span className="jt-status-chip">
              <span className="jt-status-dot" aria-hidden="true" />
              Sector 62 &amp; 128
            </span>
            <span className="jt-status-chip">Admin-Verified Hackathons</span>
            <span className="jt-status-chip">Offline 75% &amp; GPA Tools</span>
          </div>

          <div className="jt-hero-cta-row">
            <Magnet>
              <button type="button" className="jt-primary jt-cta-lg" onClick={() => onNavigate('academics')}>
                Explore Academics
              </button>
            </Magnet>
            <Magnet>
              <button type="button" className="jt-secondary jt-cta-lg" onClick={() => onNavigate('resources')}>
                Open Study Vault
              </button>
            </Magnet>
            <Magnet>
              <button
                type="button"
                className="jt-secondary jt-cta-lg jt-cta-gold"
                onClick={() => onNavigate('hackathons')}
              >
                <Trophy size={16} aria-hidden="true" />
                Explore Hackathons
              </button>
            </Magnet>
          </div>

          <div className="jt-grid jt-three jt-pillars">
            {coreFeatures.map(({ eyebrow, title, description, metric, numericMetric, metricLabel, ctaLabel, icon: Icon, tone, target }, index) => (
              <Reveal key={eyebrow} delayMs={index * 70}>
                <button
                  type="button"
                  className={`jt-pillar-card jt-tilt-card jt-glare-card jt-tone-${tone}`}
                  onMouseMove={handleTiltMove}
                  onMouseLeave={handleTiltLeave}
                  onClick={() => onNavigate(target)}
                >
                  <div className="jt-pillar-head">
                    <div className="jt-pillar-top">
                      <span className="jt-pillar-eyebrow">{eyebrow}</span>
                      <span className="jt-icon-badge">
                        <Icon size={20} />
                      </span>
                    </div>
                    <strong>{title}</strong>
                    <p>{description}</p>
                  </div>
                  <div className="jt-pillar-stat">
                    <div>
                      <b>
                        {numericMetric ? <CountUp to={numericMetric.to} suffix={numericMetric.suffix} /> : metric}
                      </b>
                      <span>{metricLabel}</span>
                    </div>
                    <span className="jt-pillar-cta">
                      {ctaLabel} <ArrowUpRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Infinite Marquee Strip (Obsidian & Gold) */}
      <div className="jt-marquee" aria-label="Workspace capabilities">
        <div className="jt-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((label, idx) => (
            <span className="jt-marquee-item" key={`${label}-${idx}`}>
              <span className="jt-marquee-dot" aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* 2. Interactive 3D Circular Orbital Showcase */}
      <section
        className="jt-coverflow-section"
        aria-labelledby="jt-carousel-title"
      >
        <Reveal>
          <div className="jt-section-head jt-section-head-centered">
            <span className="jt-kicker">WORKSPACE SHOWCASE</span>
            <h2 id="jt-carousel-title">
              Everything students need, <span className="jt-editorial-em">connected.</span>
            </h2>
            <div className="jt-coverflow-tabs" role="tablist" aria-label="Workspace categories">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'academics'}
                className={activeTab === 'academics' ? 'active' : ''}
                onClick={() => {
                  setActiveTab('academics');
                  targetAngleRef.current = 0;
                  currentAngleRef.current = 0;
                  cursorAnchorRef.current = 0;
                  frontIndexRef.current = 0;
                  setFrontIndex(0);
                }}
              >
                Academics &amp; Prep
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'campus'}
                className={activeTab === 'campus' ? 'active' : ''}
                onClick={() => {
                  setActiveTab('campus');
                  targetAngleRef.current = 0;
                  currentAngleRef.current = 0;
                  cursorAnchorRef.current = 0;
                  frontIndexRef.current = 0;
                  setFrontIndex(0);
                }}
              >
                Campus &amp; Career
              </button>
            </div>
            <div className="jt-title-bar" aria-hidden="true" />
          </div>

          <div
            ref={stageRef}
            className="jt-coverflow-stage"
            tabIndex={0}
            aria-label="Interactive 3D circular workspace showcase. Move cursor to steer cards or click any card to open."
            onKeyDown={event => {
              if (event.key === 'ArrowLeft') prevSlide();
              if (event.key === 'ArrowRight') nextSlide();
            }}
            onMouseEnter={handleStageMouseEnter}
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
            onMouseDown={event => handlePointerDown(event.clientX)}
            onMouseUp={event => handlePointerEnd(event.clientX)}
            onTouchStart={event => handlePointerDown(event.touches[0].clientX)}
            onTouchEnd={event => handlePointerEnd(event.changedTouches[0].clientX)}
          >
            <button
              type="button"
              className="jt-cf-arrow jt-cf-prev"
              aria-label="Previous workspace"
              onClick={prevSlide}
            >
              <ChevronLeft size={18} />
            </button>

            <div
              className="jt-cf-track"
              style={{
                position: 'relative',
                height: isCompactStage ? 310 : 370,
                width: '100%',
              }}
            >
              {items.map((item, idx) => {
                const isHovered = hoveredIdx === idx;
                const isFront = idx === frontIndex;
                const Icon = item.icon;
                const initialSlot = computeOrbitSlotStyle(idx, total, 0, 960, false);

                return (
                  <div
                    key={`${activeTab}-${item.title}`}
                    ref={el => {
                      slotRefs.current[idx] = el;
                    }}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transform: initialSlot.transform,
                      zIndex: initialSlot.zIndex,
                      filter: initialSlot.filter,
                      willChange: 'transform',
                    }}
                  >
                    <button
                      type="button"
                      className={`jt-cf-card jt-cf-surface-${item.surface} ${isFront || isHovered ? 'is-center' : ''}`}
                      onClick={() => onNavigate(item.target)}
                      onMouseEnter={() => {
                        hoveredCardRef.current = idx;
                        setHoveredIdx(idx);
                      }}
                      onMouseLeave={() => {
                        if (hoveredCardRef.current === idx) {
                          hoveredCardRef.current = null;
                          setHoveredIdx(null);
                        }
                      }}
                      style={{
                        opacity: 1,
                        filter: 'none',
                        transition: 'box-shadow 0.2s ease',
                      }}
                    >
                      <div className="jt-cf-card-top">
                        <span className="jt-cf-tag">{item.tag}</span>
                        <span className="jt-cf-icon">
                          <Icon size={24} />
                        </span>
                      </div>
                      <div className="jt-cf-card-bottom">
                        <strong>{item.title}</strong>
                        <span>{item.subtitle}</span>
                        {(isFront || isHovered) && <em className="jt-cf-open">Open workspace →</em>}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="jt-cf-arrow jt-cf-next"
              aria-label="Next workspace"
              onClick={nextSlide}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="jt-cf-dots">
            {items.map((item, idx) => (
              <button
                key={item.title}
                type="button"
                aria-label={`Show ${item.title}`}
                className={idx === frontIndex ? 'active' : ''}
                onClick={() => jumpToIndex(idx)}
              />
            ))}
          </div>
          <p className="jt-cf-hint">
            Move cursor across cards to revolve · Click any card to open
          </p>
        </Reveal>
      </section>

      {/* 3. About & Interactive Semester Command Center */}
      <section className="jt-about-section" aria-labelledby="jt-about-title">
        <Reveal>
          <div className="jt-about-card">
            <div className="jt-about-grid">
              <div>
                <span className="jt-kicker">ABOUT THE WORKSPACE</span>
                <h2 id="jt-about-title">Built for JIIT, around your semester.</h2>
                <p>
                  Instead of hunting across scattered links for PYQs, calculating attendance manually, or losing track of exam dates, JIIT Toppers brings your essential academic planning tools into one focused interface.
                </p>
                <p>
                  Official JIIT sources stay clearly labelled, and personal records remain strictly under your control.
                </p>
                <Magnet>
                  <button type="button" className="jt-primary" onClick={() => onNavigate('resources')}>
                    Browse Study Vault
                  </button>
                </Magnet>
              </div>

              <div className="jt-command-card">
                <div className="jt-command-head">
                  <div className="jt-hero-card-badge">
                    <GraduationCap size={24} />
                  </div>
                  <div className="jt-command-pills" role="tablist" aria-label="Command center preview">
                    {(['attendance', 'sgpa', 'exams'] as const).map(mode => (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={previewMode === mode}
                        className={previewMode === mode ? 'active' : ''}
                        onClick={() => setPreviewMode(mode)}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="jt-command-body" key={previewMode}>
                  <span className="jt-kicker">{preview.label}</span>
                  <strong className="jt-command-metric">{preview.value}</strong>
                  <p>{preview.note}</p>
                </div>
                <div className="jt-stat-row">
                  <b>01<small>Choose a semester</small></b>
                  <b>02<small>Find resources</small></b>
                  <b>03<small>Plan ahead</small></b>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 4. Vision Section (Cream, Beige, Gold, Obsidian) */}
      <section className="jt-vision-section" aria-labelledby="jt-vision-title">
        <Reveal>
          <div className="jt-section-head jt-section-head-centered">
            <span className="jt-kicker">OUR VISION</span>
            <h2 id="jt-vision-title">One student-first platform.</h2>
            <p className="jt-vision-lead">
              Centralizing academics, career preparation, peer community, and campus utilities with transparent source boundaries.
            </p>
          </div>
        </Reveal>

        <div className="jt-vision-grid">
          {visionCards.map(({ icon: Icon, title, description, tone }, index) => (
            <Reveal key={title} delayMs={index * 60}>
              <div
                className={`jt-vision-card jt-tilt-card jt-glare-card jt-vision-${tone}`}
                onMouseMove={handleTiltMove}
                onMouseLeave={handleTiltLeave}
              >
                <div className="jt-vision-icon">
                  <Icon size={22} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 5. FAQ Accordion */}
      <section className="jt-faq-section" aria-labelledby="jt-faq-title">
        <Reveal>
          <div className="jt-section-head jt-section-head-centered">
            <span className="jt-kicker">QUESTIONS &amp; CLARITY</span>
            <h2 id="jt-faq-title">How JIIT Toppers works.</h2>
            <div className="jt-title-bar" aria-hidden="true" />
          </div>
          <div className="jt-faq-list">
            {faqs.map((item, index) => {
              const isOpen = openFaq === index;
              return (
                <div className={`jt-faq-item ${isOpen ? 'open' : ''}`} key={item.question}>
                  <button
                    type="button"
                    className="jt-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                  >
                    <span>{item.question}</span>
                    <ChevronDown size={18} className="jt-faq-chevron" aria-hidden="true" />
                  </button>
                  <div className="jt-faq-panel" hidden={!isOpen}>
                    <p>{item.answer}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </section>

      {/* 6. Connect & Contribute Section */}
      <section className="jt-connect-section" aria-labelledby="jt-connect-title">
        <Reveal>
          <div className="jt-connect-grid">
            <form className="jt-connect-form" onSubmit={handleConnectSubmit}>
              <span className="jt-kicker">SUGGESTIONS &amp; FEEDBACK</span>
              <h2 id="jt-connect-title">Send a note</h2>
              <label>
                Your Name
                <input
                  type="text"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </label>
              <label>
                Email Address
                <input
                  type="email"
                  value={contactEmail}
                  onChange={e => setContactEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                />
              </label>
              <label>
                Message
                <textarea
                  rows={4}
                  value={contactMessage}
                  onChange={e => setContactMessage(e.target.value)}
                  placeholder="Share a syllabus link, feature idea, or correction"
                  required
                />
              </label>
              <button type="submit" className="jt-primary jt-connect-submit">
                <Send size={15} aria-hidden="true" />
                Draft Note
              </button>
              {contactStatus && <p className="jt-connect-status" role="status">{contactStatus}</p>}
            </form>

            <div className="jt-connect-aside">
              <span className="jt-kicker">OPEN SOURCE &amp; VERIFIED</span>
              <h3>Ready to Connect?</h3>
              <p>
                JIIT Toppers is open source and built for JIIT Noida students. Explore the repository, verify official university notices, or jump straight into PYQJIIT.
              </p>
              <div className="jt-connect-links">
                <a href="https://github.com/kaustubhdua/Jiit-toppers-" target="_blank" rel="noopener noreferrer">
                  GitHub Repository <ArrowUpRight size={15} aria-hidden="true" />
                </a>
                <a href="https://pyqjiit.rushilk.dev/" target="_blank" rel="noopener noreferrer">
                  PYQJIIT Archive <ArrowUpRight size={15} aria-hidden="true" />
                </a>
                <a href="https://www.jiit.ac.in/" target="_blank" rel="noopener noreferrer">
                  Official JIIT Portal <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
