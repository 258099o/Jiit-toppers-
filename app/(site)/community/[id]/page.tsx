import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, EyeOff, MessagesSquare } from 'lucide-react';
import { ReplyActions, ReplyComposer, ThreadActions } from '@/components/community/thread-actions';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { Avatar, EmptyState, formatDate, timeAgo } from '@/components/ui/display';
import { isModerator } from '@/lib/auth/current-user';
import { getViewer } from '@/lib/auth/viewer';
import { getDiscussion } from '@/lib/server/community';
import { isId } from '@/lib/server/params';
import { CATEGORY_LABEL } from '@/lib/site/community';
import { VerifiedBadge } from '@/components/ui/verified-badge';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!isId(id)) return { title: 'Thread not found' };
  const discussion = await getDiscussion(id, null);
  return { title: discussion && discussion !== 'unavailable' ? discussion.title : 'Community thread' };
}

function RoleBadge({ role }: { role: string }) {
  if (role === 'ADMIN') return <span className="badge badge-ink">Admin</span>;
  if (role === 'MODERATOR') return <span className="badge badge-info">Moderator</span>;
  if (role === 'CONTRIBUTOR') return <span className="badge badge-success">Contributor</span>;
  return null;
}

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const viewer = await getViewer();
  const user = viewer.user;
  const moderator = user ? isModerator(user) : false;
  const discussion = await getDiscussion(id, user ? { id: user.id, moderator } : null);
  if (discussion === 'unavailable') {
    return <div className="container stack"><EmptyState icon={MessagesSquare} title="This thread is unavailable right now" description="The community database could not be reached. Please try again shortly." /></div>;
  }
  if (!discussion) notFound();

  const isAuthor = Boolean(user && discussion.author?.id === user.id);
  const accepted = discussion.replies.find(reply => reply.id === discussion.acceptedReplyId);
  const replies = accepted ? [accepted, ...discussion.replies.filter(reply => reply.id !== accepted.id)] : discussion.replies;
  const visibleCount = discussion.replies.filter(reply => !reply.isHidden).length;

  return (
    <div className="container container-narrow stack stack-lg">
      <Link href="/community" className="link-arrow small on-sky"><ArrowLeft size={14} aria-hidden="true" /> Back to community</Link>

      <article className="card stack" aria-labelledby="thread-title">
        {discussion.isHidden && (
          <div className="notice notice-danger"><EyeOff size={16} aria-hidden="true" /><div><strong>Hidden from students.</strong>{discussion.hiddenReason && <p className="small">Reason: {discussion.hiddenReason}</p>}</div></div>
        )}
        <div className="row" style={{ gap: 8 }}>
          <span className="badge badge-accent">{CATEGORY_LABEL[discussion.category]}</span>
          {accepted && <span className="badge badge-success"><CheckCircle2 size={12} aria-hidden="true" /> Answered</span>}
          {discussion.tags.map(tag => <Link key={tag} href={`/community?tag=${encodeURIComponent(tag)}`} className="tiny muted">#{tag}</Link>)}
        </div>
        <h1 id="thread-title" className="h2">{discussion.title}</h1>
        <div className="row small muted" style={{ gap: 8 }}>
          <Avatar name={discussion.author?.name} size="sm" />
          {discussion.author ? <Link href={`/community/u/${discussion.author.id}`}>{discussion.author.name ?? 'JIIT student'}</Link> : <span>Former member</span>}
          {discussion.author && <RoleBadge role={discussion.author.role} />}
          {discussion.author?.college && <VerifiedBadge compact />}
          <span aria-hidden="true">·</span>
          <time dateTime={discussion.createdAt.toISOString()} title={formatDate(discussion.createdAt)}>{timeAgo(discussion.createdAt)}</time>
          {discussion.updatedAt.getTime() - discussion.createdAt.getTime() > 60_000 && <span>(edited)</span>}
        </div>
        <div className="thread-body">{discussion.body}</div>
        <ThreadActions discussion={discussion} isAuthor={isAuthor} isModerator={moderator} signedIn={Boolean(user)} />
      </article>

      <section className="stack" aria-labelledby="replies-title">
        <h2 id="replies-title" className="h4">{visibleCount} {visibleCount === 1 ? 'reply' : 'replies'}</h2>
        {replies.length > 0 && (
          <div className="card" style={{ paddingBlock: 4 }}>
            {replies.map(reply => {
              const isAccepted = reply.id === discussion.acceptedReplyId;
              if (reply.isHidden && !moderator) {
                return <div key={reply.id} className="reply is-hidden small muted"><EyeOff size={13} aria-hidden="true" /> This reply was hidden by a moderator.</div>;
              }
              return (
                <div key={reply.id} id={`reply-${reply.id}`} className={`reply stack stack-sm ${isAccepted ? 'is-accepted' : ''} ${reply.isHidden ? 'is-hidden' : ''}`}>
                  <div className="row small muted" style={{ gap: 8 }}>
                    <Avatar name={reply.author?.name} size="sm" />
                    {reply.author ? <Link href={`/community/u/${reply.author.id}`}>{reply.author.name ?? 'JIIT student'}</Link> : <span>Former member</span>}
                    {reply.author && <RoleBadge role={reply.author.role} />}
                    {reply.author?.college && <VerifiedBadge compact />}
                    <span aria-hidden="true">·</span>
                    <time dateTime={reply.createdAt.toISOString()}>{timeAgo(reply.createdAt)}</time>
                    {isAccepted && <span className="badge badge-success"><CheckCircle2 size={12} aria-hidden="true" /> Accepted answer</span>}
                    {reply.isHidden && <span className="badge badge-danger">Hidden{reply.hiddenReason ? `: ${reply.hiddenReason}` : ''}</span>}
                  </div>
                  <div className="thread-body small">{reply.body}</div>
                  <ReplyActions
                    reply={reply}
                    discussionId={discussion.id}
                    isAuthor={Boolean(user && reply.author?.id === user.id)}
                    isModerator={moderator}
                    canAccept={isAuthor && discussion.category === 'QUESTION'}
                    isAccepted={isAccepted}
                    signedIn={Boolean(user)}
                  />
                </div>
              );
            })}
          </div>
        )}
        {user ? <ReplyComposer discussionId={discussion.id} /> : <ViewerGate viewer={viewer} next={`/community/${discussion.id}`} feature="replies" />}
      </section>
    </div>
  );
}
