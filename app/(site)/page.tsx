import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarClock,
  Calculator,
  CheckCircle2,
  GraduationCap,
  LayoutDashboard,
  Lock,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { HeroAttendance } from '@/components/landing/hero-attendance';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { getViewer } from '@/lib/auth/viewer';
import { primaryNav, quickActions } from '@/lib/site/nav';

export const metadata: Metadata = {
  title: 'JIIT Toppers: your semester, organised',
  description:
    'A student-built workspace for JIIT: track grades and attendance, plan exams, find verified study resources, manage placements and ask the community.',
};

const pillars = [
  {
    icon: GraduationCap,
    title: 'Academics that add up',
    body: 'Record each semester, import grade cards from CSV, and see SGPA, CGPA and attendance trends. Then forecast the SGPA you need next.',
    href: '/academics',
    cta: 'Open academics',
    span: 'b-4',
    tone: '',
  },
  {
    icon: BookOpen,
    title: 'A study vault you can trust',
    body: 'Notes, PYQs and lab files, each marked as verified or community-submitted and reviewed before it appears.',
    href: '/vault',
    cta: 'Browse the vault',
    span: 'b-2',
    tone: 'icon-tile-warm',
  },
  {
    icon: CalendarClock,
    title: 'Exams without panic',
    body: 'Add your T1, T2, T3 and end-sem dates, get live countdowns, build a revision plan and export it to your calendar.',
    href: '/exams',
    cta: 'Plan exams',
    span: 'b-2',
    tone: '',
  },
  {
    icon: Briefcase,
    title: 'Careers, tracked properly',
    body: 'Placement figures cited to their sources, a private kanban for your applications, resume versions and interview experiences from seniors.',
    href: '/careers',
    cta: 'Go to careers',
    span: 'b-2',
    tone: 'icon-tile-warm',
  },
  {
    icon: MessagesSquare,
    title: 'A community that answers',
    body: 'Ask questions, mark accepted answers, find teammates for projects. Moderation and reporting are built in.',
    href: '/community',
    cta: 'Join the discussion',
    span: 'b-2',
    tone: '',
  },
];

const steps = [
  { title: 'Sign in with your email', body: 'A secure email link signs you in. Connecting your JIIT portal is optional, and that password is never stored.' },
  { title: 'Add your semester', body: 'Type in subjects or import a CSV you exported yourself. You can edit or delete it at any time.' },
  { title: 'Plan and stay ahead', body: 'Your dashboard shows attendance risk, upcoming exams, deadlines and replies in one place.' },
];

const principles = [
  { icon: ShieldCheck, title: 'Sources, not rumours', body: 'Official JIIT pages are linked, never scraped. Every placement number shows where it came from and when it was checked.' },
  { icon: Lock, title: 'Your data stays yours', body: 'Your grades and applications are visible only to you. Export everything as JSON, or delete your account, from Settings.' },
  { icon: Sparkles, title: 'Honest by design', body: 'No invented statistics or fake activity. If a feature needs configuration it says so instead of pretending to work.' },
];

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const [viewer, { account }] = await Promise.all([getViewer(), searchParams]);
  const signedIn = viewer.state === 'signed-in';

  return (
    <>
      <LegacyHashRedirect />
      {account?.startsWith('deleted') && (
        <div className="container" style={{ paddingTop: 16 }}>
          <div className="notice notice-success" role="status"><div><strong>Your account was deleted.</strong><p className="small">{account === 'deleted' ? 'Your data and sign-in identity have been removed.' : 'Your data was removed. The sign-in identity could not be removed automatically; contact a moderator if you want it erased too.'}</p></div></div>
        </div>
      )}

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-grid-lines" aria-hidden="true" />
        <div className="container">
          <div className="hero-inner">
            <Reveal y={10}>
              <Link href="/community" className="hero-pill">
                <span className="badge badge-accent">New</span>
                Community Q&amp;A with accepted answers <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 id="hero-title">
                Your whole semester, <span className="serif grad-text">organised.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="lead">
                JIIT Toppers is a student-built workspace for Jaypee Institute of Information Technology. Track grades and
                attendance, plan exams, find trusted study material and manage placements, all in one calm place.
              </p>
            </Reveal>
            <Reveal delay={0.15} className="hero-actions">
              {signedIn ? (
                <Link href="/dashboard" className="btn btn-brand btn-lg">
                  <LayoutDashboard size={18} aria-hidden="true" /> Open my dashboard
                </Link>
              ) : (
                <Link href="/sign-in?next=/dashboard" className="btn btn-brand btn-lg">
                  Get started free <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}
              <Link href="/academics?tab=calculators" className="btn btn-secondary btn-lg">
                <Calculator size={18} aria-hidden="true" /> Try the calculators
              </Link>
            </Reveal>
            <Reveal delay={0.2} className="hero-trust">
              <span><CheckCircle2 size={15} aria-hidden="true" /> Calculators work without an account</span>
              <span><CheckCircle2 size={15} aria-hidden="true" /> Portal password never stored</span>
              <span><CheckCircle2 size={15} aria-hidden="true" /> Independent student project</span>
            </Reveal>
          </div>

          <Reveal delay={0.25} className="hero-preview">
            <div className="hero-preview-bar" aria-hidden="true"><i /><i /><i /></div>
            <div className="hero-preview-grid">
              <HeroAttendance />
              <div className="card card-gradient stack-sm">
                <span className="icon-tile"><Calculator size={20} aria-hidden="true" /></span>
                <h2 className="h5">SGPA &amp; CGPA forecasting</h2>
                <p className="small muted">Enter your current CGPA and target. See the SGPA you need this semester, and whether it is achievable.</p>
                <Link href="/academics?tab=forecast" className="link-arrow">Forecast now <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
              <div className="card card-ink stack-sm">
                <span className="icon-tile icon-tile-warm"><Trophy size={20} aria-hidden="true" /></span>
                <h2 className="h5">Verified hackathons</h2>
                <p className="small">Moderated listings with source links and one-click calendar export.</p>
                <Link href="/hackathons" className="link-arrow" style={{ color: '#fff' }}>See hackathons <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-sm" aria-label="Quick tools">
        <div className="marquee">
          <div className="marquee-track">
            {[...quickActions, ...quickActions].map((action, index) => (
              <Link
                key={`${action.label}-${index}`}
                href={action.href}
                className="tool-chip"
                tabIndex={index >= quickActions.length ? -1 : undefined}
                aria-hidden={index >= quickActions.length ? true : undefined}
              >
                <Sparkles size={14} aria-hidden="true" /> {action.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="pillars-title">
        <div className="container stack-lg stack">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Everything in one place</span>
              <h2 id="pillars-title">Built around a JIIT semester</h2>
            </div>
            <p>Each part works on its own, and they share data where it helps. Exam dates feed your dashboard, and grade records feed your forecasts.</p>
          </Reveal>
          <Stagger className="bento">
            {pillars.map(pillar => (
              <StaggerItem key={pillar.href} className={pillar.span}>
                <Link href={pillar.href} className="card card-hover card-link feature-card">
                  <span className={`icon-tile ${pillar.tone}`}><pillar.icon size={22} aria-hidden="true" /></span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.body}</p>
                  <span className="link-arrow">{pillar.cta} <ArrowRight size={15} aria-hidden="true" /></span>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" aria-labelledby="how-title" style={{ background: 'var(--surface)' }}>
        <div className="container stack stack-lg">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">How it works</span>
              <h2 id="how-title">Up and running in three steps</h2>
            </div>
          </Reveal>
          <Stagger className="grid grid-3">
            {steps.map((step, index) => (
              <StaggerItem key={step.title} className="card stack-sm stack">
                <span className="step-num" aria-hidden="true">{index + 1}</span>
                <h3>{step.title}</h3>
                <p className="muted small">{step.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" aria-labelledby="explore-title">
        <div className="container stack stack-lg">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Explore</span>
              <h2 id="explore-title">Jump straight in</h2>
            </div>
            <p>Browsing is open to everyone. Your personal records need an account.</p>
          </Reveal>
          <Stagger className="grid grid-auto">
            {primaryNav.map(item => (
              <StaggerItem key={item.href}>
                <Link href={item.href} className="card card-tight card-hover card-link row" style={{ display: 'flex', flexWrap: 'nowrap' }}>
                  <span className="icon-tile"><NavIcon name={item.icon} size={20} /></span>
                  <span className="stack" style={{ ['--stack-gap' as string]: '2px' }}>
                    <strong>{item.label}</strong>
                    <span className="small muted">{item.description}</span>
                  </span>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" aria-labelledby="principles-title" style={{ paddingTop: 0 }}>
        <div className="container stack stack-lg">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Our principles</span>
              <h2 id="principles-title">Useful, private and honest</h2>
            </div>
          </Reveal>
          <Stagger className="grid grid-3">
            {principles.map(item => (
              <StaggerItem key={item.title} className="card card-muted stack-sm stack">
                <span className="icon-tile"><item.icon size={20} aria-hidden="true" /></span>
                <h3>{item.title}</h3>
                <p className="small muted">{item.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal className="cta-band stack">
            <h2>Make this semester your best one.</h2>
            <p>Free for every JIIT student. Built and maintained by students.</p>
            <div className="row">
              <Link href={signedIn ? '/dashboard' : '/sign-in?next=/dashboard'} className="btn btn-brand btn-lg">
                {signedIn ? 'Open my dashboard' : 'Create your workspace'} <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/vault" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.18)' }}>
                Browse resources
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

