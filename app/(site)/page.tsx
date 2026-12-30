import './home.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeStage } from '@/components/home/home-stage';
import { HomeFeatureShowcase } from '@/components/home/home-feature-showcase';
import { LegacyHashRedirect } from '@/components/landing/legacy-hash-redirect';
import { NavIcon } from '@/components/shell/nav-icon';
import { loadMessMenus } from '@/lib/server/mess';
import { weekStartOf } from '@/lib/mess/mess.mjs';
import { getViewer } from '@/lib/auth/viewer';
import { primaryNav } from '@/lib/site/nav';
import { OG_IMAGE, siteJsonLd } from '@/lib/site/seo';

export const metadata: Metadata = {
  title: { absolute: 'JIIT Toppers · Attendance, timetable, mess menu & exams · JIIT Noida' },
  description:
    'JIIT Toppers is a free student-built app for JIIT Noida: live attendance, timetable, mess menu, exam dates, notes, free rooms, placements and hackathons in one place, on the web and Android.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'JIIT Toppers',
    locale: 'en_IN',
    url: '/',
    title: 'JIIT Toppers · Attendance, timetable, mess menu & exams · JIIT Noida',
    description:
      'Live attendance, timetable, mess menu, exam dates, Study Vault notes, free rooms, placements and hackathons for JIIT Noida.',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JIIT Toppers · Attendance, timetable, mess menu & exams · JIIT Noida',
    description:
      'Live attendance, timetable, mess menu, exam dates, Study Vault notes, free rooms, placements and hackathons for JIIT Noida.',
    images: [OG_IMAGE],
  },
};

/** The launcher: what most students open every day, in the order they open it. */
const DAILY = ['/portal', '/timetable', '/mess', '/exams', '/vault', '/academics'];
const daily = DAILY.map(href => primaryNav.find(item => item.href === href)).filter(item => item !== undefined);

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
      {/* Static structured data built from constants, with "<" escaped. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd() }} />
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

      <div className="home-launch">
        <HomeStage
          menus={menus}
          title={user ? `${greeting}${firstName ? `, ${firstName}` : ''}.` : 'Top your semester.'}
          lead={user ? (semester ? `Semester ${semester}. Here’s what matters right now.` : 'Here’s what matters right now.') : 'Classes, attendance, exams and the mess menu for JIIT Noida, worked out for you.'}
        />
        <nav aria-label="Open" className="dock">
          {daily.map(item => (
            <Link key={item.href} href={item.href} className="dock-app">
              <span className="dock-icon"><NavIcon name={item.icon} size={22} /></span>
              <span className="dock-label">{item.href === '/portal' ? <><span className="portal-desktop">{item.label}</span><span className="portal-phone">Results & attendance</span></> : item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
      <HomeFeatureShowcase />
    </>
  );
}
