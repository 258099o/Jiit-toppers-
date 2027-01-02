import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, EyeOff, MessagesSquare } from 'lucide-react';
import { DiscussionVote } from '@/components/community/discussion-vote';
import { loadDiscussionVotes } from '@/lib/community/discussion-votes';
import { flattenReplies } from '@/lib/community/reply-tree.mjs';
import { HelpfulButton } from '@/components/community/helpful-button';
import { QuoteReply, ReplyTo, ReplyDraftProvider, ReplyActions, ReplyComposer, ThreadActions } from '@/components/community/thread-actions';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { Avatar, EmptyState, formatDate, timeAgo } from '@/components/ui/display';
import { isModerator } from '@/lib/auth/current-user';
import { getViewer } from '@/lib/auth/viewer';
import { excerpt, orderReplies, replyIdOf, replyVoteId } from '@/lib/community/votes.mjs';
import { replyVoteTotals } from '@/lib/community/vote-totals';
import { studentDb } from '@/lib/db/as-student';
import { prisma } from '@/lib/prisma';
import { getDiscussion } from '@/lib/server/community';
import { isId } from '@/lib/server/params';
import { pageMetadata } from '@/lib/site/seo';
import { CATEGORY_LABEL } from '@/lib/site/community';
import { ContributorTierBadge } from '@/components/vault/contributor-badges';
import { contributorTiers } from '@/lib/server/contributors';
import { VerifiedBadge } from '@/components/ui/verified-badge';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const discussion = isId(id) ? await getDiscussion(id, null) : null;
  if (!discussion || discussion === 'unavailable') return { title: 'Community thread', robots: { index: false } };
  return pageMetadata({ path: `/community/${id}`, title: discussion.title, description: excerpt(discussion.body) });
}

/** How many students found each reply helpful, and which ones this student marked. Counts are only extra: without them the thread still opens. */
async function loadVotes(replyIds: string[], userId: string | null) {
  const itemId = { in: replyIds.map(replyVoteId) };
  const read = (rows: { itemId: string }[]) => rows.flatMap(row => replyIdOf(row.itemId) ?? []);
  const [counts, own] = replyIds.length ? await Promise.all([
    replyVoteTotals(replyIds).catch(() => new Map<string, number>()),
    userId ? studentDb(userId).vaultVote.findMany({ where: { userId, itemId }, select: { itemId: true } }).catch(() => []) : [],
  ]) : [new Map<string, number>(), []];
  return { counts, mine: new Set(read(own)) };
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
  const found = await getDiscussion(id, user ? { id: user.id, moderator: true } : null);
  if (found === 'unavailable') {
    return <div className="container stack"><EmptyState icon={MessagesSquare} title="This thread is unavailable right now" description="The community database could not be reached. Please try again shortly." /></div>;
  }
  // A hidden thread stays open to its author, who is told why, and to moderators; to anyone else it does not exist.
  const isAuthor = Boolean(user && found?.author?.id === user.id);
  if (!found || (found.isHidden && !moderator && !isAuthor)) notFound();
  const discussion = found;
  const accepted = discussion.replies.find(reply => reply.id === discussion.acceptedReplyId);
  const [votes, postVote, tiers] = await Promise.all([
    loadVotes(discussion.replies.map(reply => reply.id), user?.id ?? null),
    loadDiscussionVotes([id], user?.id).catch(() => null),
    contributorTiers([discussion.author?.id, ...discussion.replies
      .filter(reply => !reply.isHidden || moderator || (user && reply.author?.id === user.id))
      .map(reply => reply.author?.id)]).catch(() => null),
  ]);
  const replies = orderReplies(discussion.replies.map(reply => ({ ...reply, helpful: votes.counts.get(reply.id) ?? 0 })), { acceptedId: accepted?.id, byHelpful: discussion.category === 'QUESTION' });
  const visibleCount = discussion.replies.filter(reply => !reply.isHidden).length;

  return (
    <div className="container container-narrow stack stack-lg">
      <Link href="/community" className="link-arrow small on-sky"><ArrowLeft size={14} aria-hidden="true" /> Back to community</Link>

      <article className="card stack" aria-labelledby="thread-title">
        {discussion.isHidden && (
          <div className="notice notice-danger"><EyeOff size={16} aria-hidden="true" /><div><strong>Hidden from students by a moderator.</strong>{discussion.hiddenReason && <p className="small">Reason: {discussion.hiddenReason}</p>}</div></div>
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
          {discussion.author && <ContributorTierBadge tier={tiers?.get(discussion.author.id)} inline />}
          {discussion.author?.college && <VerifiedBadge compact />}
          <span aria-hidden="true">·</span>
          <time dateTime={discussion.createdAt.toISOString()} title={formatDate(discussion.createdAt)}>{timeAgo(discussion.createdAt)}</time>
          {discussion.updatedAt.getTime() - discussion.createdAt.getTime() > 60_000 && <span>(edited)</span>}
        </div>
        <div className="thread-body">{discussion.body}</div>
        {postVote && <DiscussionVote key={`${id}-${postVote.scores.get(id)}-${postVote.mine.get(id)}`} id={id} score={postVote.scores.get(id) ?? 0} value={postVote.mine.get(id) ?? 0} canVote={Boolean(user && !isAuthor && !discussion.isHidden)} />}
        <ThreadActions discussion={discussion} isAuthor={isAuthor} isModerator={moderator} signedIn={Boolean(user)} />
      </article>

      <ReplyDraftProvider key={discussion.id}>
      <section className="stack" aria-labelledby="replies-title">
        <h2 id="replies-title" className="h4">{visibleCount} {visibleCount === 1 ? 'reply' : 'replies'}</h2>
        {replies.length > 0 && (
          <div className="card" style={{ paddingBlock: 4 }}>
            {flattenReplies(replies).map(({ reply, depth }) => {
              const isAccepted = reply.id === discussion.acceptedReplyId;
              const mine = Boolean(user && reply.author?.id === user.id);
              if (reply.isHidden && !moderator && !mine) {
                return <div key={reply.id} className="reply is-hidden small muted" style={{ marginInlineStart: depth * 12 }}><EyeOff size={13} aria-hidden="true" /> This reply was hidden by a moderator.</div>;
              }
              return (
                <div key={reply.id} id={`reply-${reply.id}`} style={{ marginInlineStart: depth * 12 }} className={`reply stack stack-sm ${isAccepted ? 'is-accepted' : ''} ${reply.isHidden ? 'is-hidden' : ''}`}>
                  <div className="row small muted" style={{ gap: 8 }}>
                    <Avatar name={reply.author?.name} size="sm" />
                    {reply.author ? <Link href={`/community/u/${reply.author.id}`}>{reply.author.name ?? 'JIIT student'}</Link> : <span>Former member</span>}
                    {reply.author && <RoleBadge role={reply.author.role} />}
                    {reply.author && <ContributorTierBadge tier={tiers?.get(reply.author.id)} inline />}
                    {reply.author?.college && <VerifiedBadge compact />}
                    <span aria-hidden="true">·</span>
                    <time dateTime={reply.createdAt.toISOString()}>{timeAgo(reply.createdAt)}</time>
                    {isAccepted && <span className="badge badge-success"><CheckCircle2 size={12} aria-hidden="true" /> Accepted answer</span>}
                    {reply.isHidden && <span className="badge badge-danger">Hidden{reply.hiddenReason ? `: ${reply.hiddenReason}` : ''}</span>}
                  </div>
                  <div className="thread-body small">{reply.body}</div>
                  <div className="row" style={{ gap: 2 }}>
                  {user && !mine && !reply.isHidden
                    ? <HelpfulButton key={`${reply.helpful}-${votes.mine.has(reply.id)}`} replyId={reply.id} helpful={reply.helpful} voted={votes.mine.has(reply.id)} />
                    : reply.helpful > 0 && <span className="tiny muted">{reply.helpful} found this helpful</span>}
                  {user && !reply.isHidden && !discussion.isHidden && (
                    <> <ReplyTo id={reply.id} author={reply.author?.name?.slice(0, 60) || 'JIIT student'} /> <QuoteReply author={reply.author?.name?.slice(0, 60) || 'JIIT student'} excerpt={reply.body.slice(0, 160) + (reply.body.length > 160 ? '…' : '')} /></>
                  )}
                  <ReplyActions
                    reply={reply}
                    discussionId={discussion.id}
                    isAuthor={mine}
                    isModerator={moderator}
                    canAccept={isAuthor && discussion.category === 'QUESTION'}
                    isAccepted={isAccepted}
                    signedIn={Boolean(user)}
                  />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {discussion.isHidden && !moderator ? null : user ? <ReplyComposer discussionId={discussion.id} /> : <ViewerGate viewer={viewer} next={`/community/${discussion.id}`} feature="replies" />}
      </section>
      </ReplyDraftProvider>
    </div>
  );
}
