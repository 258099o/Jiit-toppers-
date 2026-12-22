import type { Metadata } from 'next';
import Link from 'next/link';
import {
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
} from 'lucide-react';
import { HeroAttendance } from '@/components/landing/hero-attendance';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { QuestMap } from '@/components/landing/quest-map';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { Tilt } from '@/components/ui/tilt';
import { getViewer } from '@/lib/auth/viewer';
import { primaryNav } from '@/lib/site/nav';

export const metadata: Metadata = {
  title: 'JIIT Toppers: your semester, mapped out',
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
  { title: 'Sign in with Google or email', body: 'Use your Google account or a one-time email link. Connecting your JIIT portal is optional, and that password is never stored.' },
  { title: 'Connect My JIIT', body: 'Link your student portal once per session to see live attendance, your datesheet and results. Prefer not to? Type your numbers in instead.' },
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

      <section className="quest-hero" aria-labelledby="hero-title">
        <div className="container quest-hero-head">
          <Reveal y={12}>
            <h1 id="hero-title">Your semester, mapped out.</h1>
            <p className="lead">
              Attendance, grades, exams, notes and placements for JIIT students, each one a place on the map.
              Pick where you need to go. Topper the owl knows the way.
            </p>
            <div className="quest-hero-actions">
              {signedIn ? (
                <Link href="/dashboard" className="btn btn-brand btn-lg"><LayoutDashboard size={18} aria-hidden="true" /> Open my dashboard</Link>
              ) : (
                <Link href="/sign-in?next=/portal" className="btn btn-brand btn-lg">Start your semester</Link>
              )}
              <Link href="/academics?tab=calculators" className="btn btn-secondary btn-lg"><Calculator size={18} aria-hidden="true" /> Try the calculators</Link>
            </div>
          </Reveal>
          <p className="quest-note" aria-hidden="true">
            Every place on this map is a real tool. Click one.
            <svg width="60" height="44" viewBox="0 0 60 44" fill="none"><path d="M6 4 C 4 22, 18 36, 44 38 M36 30 L45 38 L35 43" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </p>
        </div>
        <div className="container">
          <QuestMap />
          <ul className="quest-legend" aria-label="Places on the map">
            {primaryNav.map(item => (
              <li key={item.href}>
                <Link href={item.href}>
                  <span className="icon-tile"><NavIcon name={item.icon} size={18} /></span>
                  <span><strong>{item.label}</strong><small>{item.description}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="try-title">
        <div className="container try-grid">
          <Reveal className="stack">
            <span className="eyebrow">No account needed</span>
            <h2 id="try-title">Check your attendance right now</h2>
            <p className="muted">Type the classes held and attended. You&apos;ll see how many you can miss, or how many you need, to stay at 75%. Nothing is saved.</p>
            <ul className="hero-trust-list">
              <li><CheckCircle2 size={16} aria-hidden="true" /> Calculators work without signing in</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Your portal password is never stored</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Built by JIIT students, not affiliated with JIIT</li>
            </ul>
          </Reveal>
          <Reveal delay={0.08}><HeroAttendance /></Reveal>
        </div>
      </section>

      <section className="section" aria-labelledby="pillars-title">
        <div className="container stack-lg stack">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">The places, up close</span>
              <h2 id="pillars-title">Built around a JIIT semester</h2>
            </div>
            <p>Each part works on its own, and they share data where it helps. Exam dates feed your dashboard, and grade records feed your forecasts.</p>
          </Reveal>
          <Stagger className="bento">
            {pillars.map(pillar => (
              <StaggerItem key={pillar.href} className={pillar.span}>
                <Tilt>
                <Link href={pillar.href} className="card card-link feature-card">
                  <span className={`icon-tile ${pillar.tone}`}><pillar.icon size={22} aria-hidden="true" /></span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.body}</p>
                  <span className="link-arrow">{pillar.cta}</span>
                </Link>
                </Tilt>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="section" aria-labelledby="how-title" style={{ background: 'var(--surface)' }}>
        <div className="container stack stack-lg">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Getting started</span>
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

      <section className="section" aria-labelledby="principles-title" style={{ paddingTop: 0 }}>
        <div className="container stack stack-lg">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">House rules</span>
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
                {signedIn ? 'Open my dashboard' : 'Create your workspace'}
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

