import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, LayoutDashboard, LogIn, UserRound } from 'lucide-react';
import { YourDayGate } from '@/components/home/your-day-gate';
import { CampusStrip } from '@/components/home/campus-strip';
import { SetupChecklist } from '@/components/automation/setup-checklist';
import { LazyAttendance } from '@/components/landing/lazy-attendance';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { CampusNow } from '@/components/world/campus-now';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { daysBetween, upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { dateRange } from '@/lib/calendar/format';
import { getViewer } from '@/lib/auth/viewer';
import { isCollegeEmail, parseDomains } from '@/lib/auth/college-email.mjs';
import { primaryNav } from '@/lib/site/nav';
import { QuickSetup } from '@/components/home/quick-setup';

export const metadata: Metadata = {
  title: 'JIIT Toppers: attendance, timetable, mess, exams and notes',
  description:
    'A student-built workspace for JIIT Noida: live attendance, timetable, mess menu, exam dates, notes and placements in one place.',
};

/** The things most students check every day, in the order they check them. */
const DAILY = ['/portal', '/timetable', '/mess', '/calendar', '/vault', '/exams'];
const daily = DAILY.map(href => primaryNav.find(item => item.href === href)).filter(item => item !== undefined);
const more = primaryNav.filter(item => !DAILY.includes(item.href));

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const [viewer, { account }] = await Promise.all([getViewer(), searchParams]);
  const signedIn = viewer.state === 'signed-in';
  const today = istYmd();
  const next = upcomingEntries(today, 1)[0];
  const ongoing = next ? next.start <= today : false;
  const nextIn = next && !ongoing ? `in ${daysBetween(today, next.start)} days` : null;
  const user = signedIn ? viewer.user : null;
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? null;
  const semester = user?.currentSemester && user.currentSemester <= 8 ? user.currentSemester : null;
  const hour = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));
  const greeting = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <LegacyHashRedirect />
      {account === 'idle' && (
        <div className="container" style={{ paddingTop: 16 }}>
          <div className="notice" role="status"><div><strong>You were signed out after a while with no activity.</strong><p className="small">Your timetable and plans are saved to your account. <Link href="/sign-in?next=/dashboard">Sign in again</Link> to pick up where you left off.</p></div></div>
        </div>
      )}
      {account?.startsWith('deleted') && (
        <div className="container" style={{ paddingTop: 16 }}>
          <div className="notice notice-success" role="status"><div><strong>Your account was deleted.</strong><p className="small">{account === 'deleted' ? 'Your data and sign-in identity have been removed.' : 'Your data was removed. The sign-in identity could not be removed automatically; contact a moderator if you want it erased too.'}</p></div></div>
        </div>
      )}

      <section data-fort-stop className="home-top" aria-labelledby="hero-title">
        <div className="container stack">
          <div className="home-hero">
            {user ? (
              <>
                <h1 id="hero-title">{greeting}{firstName ? `, ${firstName}` : ''}.</h1>
                <div className="lead home-greet-meta">
                  {(user.branch || semester) && <span>{[user.branch?.name, semester ? `Semester ${semester}` : null].filter(Boolean).join(' · ')}</span>}
                  {(!user.branch || !semester) && <QuickSetup needBranch={!user.branch} needSemester={!semester} college={isCollegeEmail(viewer.email, parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS))} />}
                </div>
              </>
            ) : (
              <>
                <h1 id="hero-title">Your JIIT day, in one place.</h1>
                <p className="lead">Attendance, timetable, mess menu, exam dates and notes for JIIT Noida students.</p>
              </>
            )}
            <div className="row" style={{ gap: 10 }}>
              {signedIn ? (
                <>
                  <Link href="/dashboard" className="btn btn-brand btn-lg"><LayoutDashboard size={18} aria-hidden="true" /> My dashboard</Link>
                  <Link href={semester ? `/vault?sem=${semester}` : '/vault'} className="btn btn-soft btn-lg"><BookOpen size={18} aria-hidden="true" /> {semester ? `Semester ${semester} notes` : 'Study Vault'}</Link>
                  {!user?.branch && <Link href="/account" className="btn btn-ghost btn-lg"><UserRound size={18} aria-hidden="true" /> Profile</Link>}
                </>
              ) : (
                <Link href="/sign-in?next=/dashboard" className="btn btn-brand btn-lg"><LogIn size={18} aria-hidden="true" /> Sign in with college email</Link>
              )}
            </div>
          </div>

          <div className="home-today card" role="status">
            <CampusStrip />
            <CampusNow className="small" />
            {next && (
              <Link href="/calendar" className="home-today-next small">
                <CalendarDays size={15} aria-hidden="true" />
                <span>{ongoing ? 'Now' : 'Next'} on the JIIT calendar: <strong>{next.title}</strong>, {dateRange(next)}{nextIn ? ` (${nextIn})` : ''}</span>
              </Link>
            )}
          </div>

          <SetupChecklist signedIn={signedIn} />
          <YourDayGate signedIn={signedIn} />

          <nav aria-label="Daily tools">
            <ul className="home-tiles">
              {daily.map(item => (
                <li key={item.href}>
                  <Link href={item.href} className="home-tile card">
                    <span className="icon-tile"><NavIcon name={item.icon} size={20} /></span>
                    <span className="stack stack-xs">
                      <strong>{item.label}</strong>
                      <span className="small muted">{item.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="More sections" className="home-more">
            {more.map(item => (
              <Link key={item.href} href={item.href} className="chip">
                <NavIcon name={item.icon} size={14} /> {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {!signedIn && <section data-fort-stop className="home-section lazy-section" aria-labelledby="try-title">
        <div className="container">
          <div className="card stack chapter-panel-wide">
            <h2 id="try-title" className="h3">Attendance calculator</h2>
            <p className="small muted">Classes held and attended in, classes you can miss (or need) to stay at 75% out. No account needed; nothing is saved.</p>
            <LazyAttendance />
          </div>
        </div>
      </section>}

      <section data-fort-stop className="home-section home-foot" aria-label="About">
        <div className="container">
          <p className="small muted">
            Built by JIIT students, not affiliated with JIIT. Your grades and applications are private to you.{' '}
            <Link href="/settings#data">How your data is handled <ArrowRight size={13} aria-hidden="true" /></Link>
          </p>
        </div>
      </section>
    </>
  );
}
