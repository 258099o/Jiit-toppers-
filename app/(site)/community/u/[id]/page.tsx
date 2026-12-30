import { ContributorBadges } from '@/components/vault/contributor-badges';
import type { Metadata } from 'next';
import { ROLE_INFO } from '@/lib/auth/roles.mjs';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, MessagesSquare } from 'lucide-react';
import { Avatar, EmptyState, Stat, formatDate, timeAgo } from '@/components/ui/display';
import { getPublicProfile } from '@/lib/server/community';
import { isId } from '@/lib/server/params';
import { CATEGORY_LABEL } from '@/lib/site/community';
import { VerifiedBadge } from '@/components/ui/verified-badge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Student profile', robots: { index: false } };

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const profile = await getPublicProfile(id);
  if (profile === 'unavailable') return <div className="container"><EmptyState icon={MessagesSquare} title="Profiles are unavailable right now" description="The community database could not be reached." /></div>;
  if (!profile) notFound();

  return (
    <div className="container container-narrow stack stack-lg">
      <Link href="/community" className="link-arrow small on-sky"><ArrowLeft size={14} aria-hidden="true" /> Back to community</Link>
      <header className="card row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 16 }}>
        <Avatar name={profile.name} size="lg" />
        <div className="stack stack-sm">
          <h1 className="h3">{profile.name ?? 'JIIT student'}</h1>
            <ContributorBadges id={id} />
          {profile.college && <VerifiedBadge />}
          <p className="small muted">
            {profile.role !== 'STUDENT' && `${ROLE_INFO[profile.role].label} · `}
            {profile.admissionYear ? `Batch of ${profile.admissionYear} · ` : ''}joined {formatDate(profile.createdAt, { month: 'long', year: 'numeric' })}
          </p>
          {profile.bio && <p className="small" style={{ whiteSpace: 'pre-line' }}>{profile.bio}</p>}
        </div>
      </header>
      <div className="grid grid-3">
        <div className="card"><Stat label="Threads" value={profile.discussions.length} /></div>
        <div className="card"><Stat label="Replies" value={profile._count.discussionReplies} /></div>
        <div className="card"><Stat label="Accepted answers" value={profile.acceptedAnswers} /></div>
      </div>
      <section className="stack" aria-labelledby="threads-title">
        <h2 id="threads-title" className="h4">Recent threads</h2>
        {profile.discussions.length === 0 ? <p className="muted small">No public threads yet.</p> : (
          <ul className="list card" style={{ padding: '4px 18px' }}>
            {profile.discussions.map(item => (
              <li key={item.id} className="list-item">
                <div className="list-item-body">
                  <Link href={`/community/${item.id}`} className="list-item-title">{item.title}</Link>
                  <div className="list-item-meta">{CATEGORY_LABEL[item.category]} · {item._count.replies} replies · {timeAgo(item.createdAt)}</div>
                </div>
                {item.acceptedReplyId && <CheckCircle2 size={16} className="text-success" aria-label="Answered" />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
