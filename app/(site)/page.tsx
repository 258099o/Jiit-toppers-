import type { Metadata } from 'next';
import Link from 'next/link';
import { Calculator, CheckCircle2, ChevronDown, LayoutDashboard, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { LazyAttendance } from '@/components/landing/lazy-attendance';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { Reveal } from '@/components/ui/motion';
import { getViewer } from '@/lib/auth/viewer';
import { primaryNav } from '@/lib/site/nav';

export const metadata: Metadata = {
  title: 'JIIT Toppers: hold the fort this semester',
  description:
    'A student-built workspace for JIIT: live attendance, timetable, mess menu, grades, study resources, exams and placements, each kept in its own part of the fort.',
};

const principles = [
  { icon: ShieldCheck, title: 'Sources, not rumours', body: 'Official JIIT pages are linked, never scraped. Every placement number shows where it came from and when it was checked.' },
  { icon: Lock, title: 'Your data stays yours', body: 'Your grades and applications are visible only to you. Export everything as JSON, or delete your account, from Settings.' },
  { icon: Sparkles, title: 'Honest by design', body: 'No invented statistics or fake activity. If a feature needs configuration it says so instead of pretending to work.' },
];

const darbar = primaryNav.filter(item => ['/careers', '/community', '/campus', '/hackathons'].includes(item.href));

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

      <section data-fort-stop className="fort-chapter fort-opening" aria-labelledby="hero-title">
        <div className="container">
          <Reveal y={14} className="fort-opening-copy">
            <span className="eyebrow">JIIT Toppers</span>
            <h1 id="hero-title">Hold the fort this semester.</h1>
            <p className="lead">
              Attendance, timetable, mess menu, marks, papers and placements for JIIT students, each kept in its own part of the fort.
              Scroll to walk in through the main gate.
            </p>
            <div className="fort-opening-actions">
              {signedIn ? (
                <Link href="/dashboard" className="btn btn-brand btn-lg"><LayoutDashboard size={18} aria-hidden="true" /> Open my dashboard</Link>
              ) : (
                <Link href="/sign-in?next=/portal" className="btn btn-brand btn-lg">Enter the fort</Link>
              )}
              <Link href="/academics?tab=calculators" className="btn btn-secondary btn-lg"><Calculator size={18} aria-hidden="true" /> Try the calculators</Link>
            </div>
          </Reveal>
        </div>
        <a href="#gate" className="fort-scroll-cue"><ChevronDown size={18} aria-hidden="true" /> Walk to the gate</a>
      </section>

      <section id="gate" data-fort-stop className="fort-chapter" aria-labelledby="gate-title">
        <div className="container">
          <Reveal className="chapter-panel card">
            <span className="eyebrow">The main gate</span>
            <h2 id="gate-title">Enter with your JIIT portal <span className="soft">and see your real numbers.</span></h2>
            <p>Connect My JIIT once per session to see live attendance, your datesheet and results here. Your portal password goes straight to JIIT and is never stored.</p>
            <ul className="chapter-checks">
              <li><CheckCircle2 size={16} aria-hidden="true" /> Sign in with your JIIT college email, no password</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Connecting the portal is optional</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Built by JIIT students, not affiliated with JIIT</li>
            </ul>
            <div className="row"><Link href="/portal" className="btn btn-primary"><NavIcon name="portal" size={17} /> Open My JIIT</Link></div>
          </Reveal>
        </div>
      </section>

      <section data-fort-stop className="fort-chapter is-right" aria-labelledby="day-title">
        <div className="container">
          <Reveal className="chapter-panel card">
            <span className="eyebrow">The sundial court</span>
            <h2 id="day-title">Know your day <span className="soft">before it starts.</span></h2>
            <p>Your timetable shows the class you are in now and the one coming next, with the room. The mess menu shows today&apos;s meals with the next one first.</p>
            <div className="row">
              <Link href="/timetable" className="btn btn-primary"><NavIcon name="timetable" size={17} /> Timetable</Link>
              <Link href="/mess" className="btn btn-secondary"><NavIcon name="mess" size={17} /> Mess menu</Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section data-fort-stop className="fort-chapter lazy-section" aria-labelledby="try-title">
        <div className="container">
          <Reveal className="chapter-panel chapter-panel-wide card">
            <span className="eyebrow">The records hall</span>
            <h2 id="try-title">Check your attendance <span className="soft">right now, no account needed.</span></h2>
            <p>Type the classes held and attended to see how many you can miss, or how many you need, to stay at 75%. Nothing is saved and no account is needed.</p>
            <LazyAttendance />
          </Reveal>
        </div>
      </section>

      <section data-fort-stop className="fort-chapter is-right lazy-section" aria-labelledby="study-title">
        <div className="container">
          <Reveal className="chapter-panel card">
            <span className="eyebrow">The library and the watchtower</span>
            <h2 id="study-title">Study from papers you can trust, <span className="soft">then face the exams.</span></h2>
            <p>Notes and previous papers in the Study Vault are each marked verified or community-submitted. In Exams, add your T1, T2, T3 and end-sem dates for countdowns and a revision plan you can export to your calendar.</p>
            <div className="row">
              <Link href="/vault" className="btn btn-primary"><NavIcon name="vault" size={17} /> Study Vault</Link>
              <Link href="/exams" className="btn btn-secondary"><NavIcon name="exams" size={17} /> Exams</Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section data-fort-stop className="fort-chapter lazy-section" aria-labelledby="darbar-title">
        <div className="container">
          <Reveal className="chapter-panel card">
            <span className="eyebrow">The darbar hall</span>
            <h2 id="darbar-title">Everything that needs you, <span className="soft">in one hall.</span></h2>
            <p>Your dashboard collects attendance risk, upcoming exams, deadlines and replies. The rest of the fort is a short walk away.</p>
            <ul className="chapter-links">
              {darbar.map(item => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <span className="icon-tile"><NavIcon name={item.icon} size={18} /></span>
                    <span><strong>{item.label}</strong><small>{item.description}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="row"><Link href={signedIn ? '/dashboard' : '/sign-in?next=/dashboard'} className="btn btn-primary"><LayoutDashboard size={17} aria-hidden="true" /> {signedIn ? 'Open my dashboard' : 'Set up my dashboard'}</Link></div>
          </Reveal>
        </div>
      </section>

      <section data-fort-stop className="fort-chapter fort-finale lazy-section" aria-labelledby="rules-title">
        <div className="container stack stack-lg">
          <Reveal className="chapter-panel chapter-panel-wide card card-ink">
            <span className="eyebrow">From the ramparts</span>
            <h2 id="rules-title">The rules of this fort <span className="soft">are short.</span></h2>
            <div className="grid grid-3">
              {principles.map(item => (
                <div key={item.title} className="stack stack-sm">
                  <span className="icon-tile"><item.icon size={20} aria-hidden="true" /></span>
                  <h3>{item.title}</h3>
                  <p className="small">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="row">
              <Link href={signedIn ? '/dashboard' : '/sign-in?next=/dashboard'} className="btn btn-brand btn-lg">
                {signedIn ? 'Open my dashboard' : 'Enter the fort'}
              </Link>
              <Link href="/vault" className="btn btn-secondary btn-lg">Browse resources</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
