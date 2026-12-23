import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HomeStage } from '@/components/home/home-stage';
import { CountdownCard } from '@/components/home/countdown-card';
import { ComingUp } from '@/components/home/coming-up';
import { MealNow } from '@/components/home/meal-now';
import { CampusStrip } from '@/components/home/campus-strip';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { CampusNow } from '@/components/world/campus-now';
import { loadMessMenus } from '@/lib/server/mess';
import { weekStartOf } from '@/lib/mess/mess.mjs';
import { getViewer } from '@/lib/auth/viewer';
import { primaryNav } from '@/lib/site/nav';

export const metadata: Metadata = {
  title: 'JIIT Toppers: attendance, timetable, mess, exams and notes',
  description:
    'A student-built workspace for JIIT Noida: live attendance, timetable, mess menu, exam dates, notes and placements in one place.',
};

/** The launcher: what most students open every day, in the order they open it. */
const DAILY = ['/portal', '/timetable', '/mess', '/exams', '/vault', '/academics'];
const daily = DAILY.map(href => primaryNav.find(item => item.href === href)).filter(item => item !== undefined);
const more = primaryNav.filter(item => !DAILY.includes(item.href));

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const [viewer, { account }, menus] = await Promise.all([getViewer(), searchParams, loadMessMenus(weekStartOf())]);
  const signedIn = viewer.state === 'signed-in';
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

      <section data-fort-stop className="home-top">
        <div className="container stack stack-lg">
          <HomeStage
            signedIn={signedIn}
            title={user ? `${greeting}${firstName ? `, ${firstName}` : ''}.` : 'Top your semester.'}
            lead={user ? (semester ? `Semester ${semester}. Here’s what matters today.` : 'Here’s what matters today.') : 'Classes, attendance, exams, the mess menu and notes for JIIT Noida, worked out for you.'}
          />

          <nav aria-label="Open" className="launcher">
            {daily.map(item => (
              <Link key={item.href} href={item.href} className="launcher-tile">
                <span className="launcher-icon"><NavIcon name={item.icon} size={24} /></span>
                <strong>{item.label}</strong>
                <span className="launcher-hint">{item.description}</span>
              </Link>
            ))}
          </nav>

          <div className="home-cards">
            <CountdownCard />
            <ComingUp limit={4} />
            <section className="home-card around" aria-label="Around campus">
              <MealNow menus={menus} />
              <CampusNow className="small" />
              <CampusStrip />
            </section>
          </div>

          <nav aria-label="Everything else" className="home-more-links">
            {more.map(item => (
              <Link key={item.href} href={item.href}><NavIcon name={item.icon} size={15} /> {item.label}</Link>
            ))}
          </nav>
        </div>
      </section>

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
