import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, GraduationCap, Settings, UserRound } from 'lucide-react';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { Avatar, PageHeader, formatDate } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Your profile', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const viewer = await getViewer();
  const user = viewer.user;

  return (
    <div className="container container-narrow stack stack-lg">
      <PageHeader eyebrow="Account" title="Your profile" lead="Your name, batch and bio appear on your community posts. Your email is never shown to other students." />
      {!user ? (
        <ViewerGate viewer={viewer} next="/account" feature="profile" />
      ) : (
        <>
          <section className="card row" style={{ flexWrap: 'nowrap', gap: 16 }}>
            <Avatar name={user.name ?? viewer.email} size="lg" />
            <div className="stack stack-sm" style={{ minWidth: 0 }}>
              <strong className="truncate">{user.name ?? 'Add your name'}</strong>
              <span className="small muted truncate">{viewer.email} · private</span>
              <span className="tiny muted">{user.role === 'ADMIN' ? 'Admin' : user.role === 'MODERATOR' ? 'Moderator' : 'Student'} · member since {formatDate(user.createdAt, { month: 'long', year: 'numeric' })}</span>
            </div>
          </section>
          <section className="card stack" aria-labelledby="profile-title">
            <h2 id="profile-title" className="h4 row"><UserRound size={18} aria-hidden="true" /> Profile details</h2>
            <ProfileForm initial={{ name: user.name, bio: user.bio, admissionYear: user.admissionYear, currentSemester: user.currentSemester }} />
          </section>
          <div className="grid grid-3">
            <Link href={`/community/u/${user.id}`} className="card card-hover card-link stack stack-sm"><strong className="row">See public profile <ArrowRight size={14} aria-hidden="true" /></strong><span className="small muted">What other students see.</span></Link>
            <Link href="/academics?tab=records" className="card card-hover card-link stack stack-sm"><strong className="row"><GraduationCap size={16} aria-hidden="true" /> Academic records</strong><span className="small muted">Grades, attendance and imports.</span></Link>
            <Link href="/settings" className="card card-hover card-link stack stack-sm"><strong className="row"><Settings size={16} aria-hidden="true" /> Settings</strong><span className="small muted">Theme, notifications, data and account.</span></Link>
          </div>
        </>
      )}
    </div>
  );
}
