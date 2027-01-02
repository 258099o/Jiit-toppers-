import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import Link from 'next/link';
import { CheckCircle2, ChevronLeft, ChevronRight, MessageCircle, MessagesSquare, PenSquare, Search } from 'lucide-react';
import { Avatar, EmptyState, PageHeader, timeAgo } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { isModerator } from '@/lib/auth/current-user';
import { clampPage } from '@/lib/server/params';
import { listDiscussions, parseCategory, popularTags, type CommunitySort } from '@/lib/server/community';
import { CATEGORY_LABEL } from '@/lib/site/community';
import { DISCORD_INVITE } from '@/lib/site/owner';
import { OwnerIcon } from '@/components/shell/owner-icon';
import { DiscussionVote } from '@/components/community/discussion-vote';
import { loadDiscussionVotes } from '@/lib/community/discussion-votes';
import { ContributorTierBadge } from '@/components/vault/contributor-badges';
import { contributorTiers } from '@/lib/server/contributors';
import { VerifiedBadge } from '@/components/ui/verified-badge';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/community',
    title: 'JIIT Student Community: questions and answers',
    description: 'Ask questions, share projects and resources, and find teammates with other JIIT Noida students. Moderated, with accepted answers.',
  }),
};
export const dynamic = 'force-dynamic';

type Search = { category?: string; q?: string; tag?: string; sort?: string; page?: string };

function href(current: Search, patch: Partial<Search>) {
  const next = new URLSearchParams();
  const merged = { ...current, ...patch };
  for (const [key, value] of Object.entries(merged)) if (value) next.set(key, value);
  const query = next.toString();
  return `/community${query ? `?${query}` : ''}`;
}

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const category = parseCategory(params.category);
  const sort: CommunitySort = params.sort === 'trending' || params.sort === 'unreplied' || params.sort === 'new' || params.sort === 'unanswered' ? params.sort : 'active';
  const q = params.q?.trim().slice(0, 80) || undefined;
  const tag = params.tag?.trim().toLowerCase().slice(0, 30) || undefined;
  const page = clampPage(params.page);
  const viewer = await getViewer();
  const moderator = viewer.user ? isModerator(viewer.user) : false;
  const [result, tags] = await Promise.all([
    listDiscussions({ category, q, tag, sort, page, includeHidden: moderator }),
    popularTags(),
  ]);
  const [votes, tiers] = await Promise.all([
    loadDiscussionVotes(result?.items.map(item => item.id) ?? [], viewer.user?.id).catch(() => null),
    contributorTiers(result?.items.map(item => item.author?.id) ?? []).catch(() => null),
  ]);
  const current: Search = { category: category?.toLowerCase(), q, tag, sort: sort === 'active' ? undefined : sort };

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Community"
        lead="Talk about campus life, ask questions, share ideas and find teammates."
        actions={<Link href={viewer.user ? '/community/new' : '/sign-in?next=/community/new'} className="btn btn-brand"><PenSquare size={16} aria-hidden="true" /> Start a thread</Link>}
      />

      <div className="stack">
        <form className="row community-search" role="search" action="/community">
          {current.sort && <input type="hidden" name="sort" value={current.sort} />}
          {category && <input type="hidden" name="category" value={category.toLowerCase()} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          <label className="sr-only" htmlFor="community-search">Search discussions</label>
          <div className="search" style={{ flex: 1, minWidth: 220 }}>
            <Search size={16} aria-hidden="true" />
            <input id="community-search" className="input" name="q" defaultValue={q} placeholder="Search titles and posts" />
          </div>
          <button className="btn btn-secondary" type="submit">Search</button>
        </form>
        <div className="row-between">
          <nav className="chip-group" aria-label="Filter by type">
            <Link className={`chip ${!category ? 'is-active' : ''}`} href={href(current, { category: undefined, page: undefined })} aria-current={!category ? 'page' : undefined}>All</Link>
            {(Object.keys(CATEGORY_LABEL) as (keyof typeof CATEGORY_LABEL)[]).map(value => (
              <Link key={value} className={`chip ${category === value ? 'is-active' : ''}`} href={href(current, { category: value.toLowerCase(), page: undefined })} aria-current={category === value ? 'page' : undefined}>{value === 'CAMPUS' ? CATEGORY_LABEL[value] : CATEGORY_LABEL[value] + 's'}</Link>
            ))}
          </nav>
          <nav className="tabs community-sorts" aria-label="Sort">
            {(['active', 'trending', 'new', 'unanswered', 'unreplied'] as const).map(value => (
              <Link key={value} className="tab" href={href(current, { sort: value === 'active' ? undefined : value, page: undefined })} aria-current={sort === value ? 'page' : undefined}>
                {sort === value && <span className="tab-indicator" aria-hidden="true" />}
                <span>{value === 'active' ? 'Active' : value === 'trending' ? 'Trending' : value === 'new' ? 'Newest' : value === 'unreplied' ? 'No replies' : 'Unanswered'}</span>
              </Link>
            ))}
          </nav>
        </div>
        {(q || tag) && (
          <p className="small muted">
            {result ? `${result.total} result${result.total === 1 ? '' : 's'}` : 'Results'}{q ? ` for “${q}”` : ''}{tag ? ` tagged #${tag}` : ''} · <Link href={href(current, { q: undefined, tag: undefined, page: undefined })}>Clear</Link>
          </p>
        )}
      </div>

      <div className="community-layout">
        <section aria-label="Discussions" className="stack">
          {sort === 'trending' && <p className="small muted">Posts from the last seven days, ranked by votes and visible replies.</p>}
          {sort === 'unreplied' && <p className="small muted">Be the first to help. These threads have no visible replies.</p>}
          {!result ? (
            <EmptyState icon={MessagesSquare} title="Discussions are unavailable" description="The community database is not reachable on this deployment." />
          ) : result.items.length === 0 ? (
            <EmptyState icon={MessagesSquare} title={sort === 'unreplied' ? 'No threads waiting for a first reply' : q || tag || category ? 'Nothing matches those filters' : 'No discussions yet'} description={q || tag || category ? 'Try a different search or clear the filters.' : 'Start the first thread and help set the tone.'}>
              <Link className="btn btn-brand" href={viewer.user ? '/community/new' : '/sign-in?next=/community/new'}>Start a thread</Link>
            </EmptyState>
          ) : (
            <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {result.items.map(item => (
                <li key={item.id}>
                  <article className="card card-hover thread-card">
                    <div className="row" style={{ gap: 8 }}>
                      <span className="badge badge-accent">{CATEGORY_LABEL[item.category]}</span>
                      {item.acceptedReplyId && <span className="badge badge-success"><CheckCircle2 size={12} aria-hidden="true" /> Answered</span>}
                      {item.isHidden && <span className="badge badge-danger">Hidden</span>}
                      {item.tags.map(t => <Link key={t} href={href(current, { tag: t, page: undefined })} className="tiny muted">#{t}</Link>)}
                    </div>
                    <h2 className="h5"><Link href={`/community/${item.id}`} className="stretched-link">{item.title}</Link></h2>
                    <p className="small muted line-clamp-2">{item.body}</p>
                    <div className="row tiny muted" style={{ gap: 8 }}>
                      <Avatar name={item.author?.name} size="sm" />
                      <span>{item.author?.name ?? 'Former member'}</span>
                      {item.author && <ContributorTierBadge tier={tiers?.get(item.author.id)} inline />}
                      {item.author?.college && <VerifiedBadge compact />}
                      <span aria-hidden="true">·</span>
                      <span>active {timeAgo(item.lastActivityAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="row" style={{ gap: 4 }}><MessageCircle size={12} aria-hidden="true" /> {item._count.replies}</span>
                    </div>
                    {votes && <DiscussionVote key={`${item.id}-${votes.scores.get(item.id)}-${votes.mine.get(item.id)}`} id={item.id} score={votes.scores.get(item.id) ?? 0} value={votes.mine.get(item.id) ?? 0} canVote={Boolean(viewer.user && item.author?.id !== viewer.user.id && !item.isHidden)} />}
                  </article>
                </li>
              ))}
            </ul>
          )}
          {result && result.pageCount > 1 && (
            <nav className="row-between" aria-label="Pages">
              {page > 1 ? <Link className="btn btn-secondary btn-sm" href={href(current, { page: String(page - 1) })}><ChevronLeft size={15} aria-hidden="true" /> Previous</Link> : <span />}
              <span className="small muted">Page {page} of {result.pageCount}</span>
              {page < result.pageCount ? <Link className="btn btn-secondary btn-sm" href={href(current, { page: String(page + 1) })}>Next <ChevronRight size={15} aria-hidden="true" /></Link> : <span />}
            </nav>
          )}
        </section>

        <aside className="stack" aria-label="Community information">
          <div className="card stack stack-sm">
            <h2 className="h5">Join us on Discord</h2>
            <p className="small muted" style={{ margin: 0 }}>Chat with other JIIT students, first years included. Keep questions worth finding again here.</p>
            <a className="btn btn-primary" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer"><OwnerIcon name="discord" size={18} /> Open Discord</a>
          </div>
          {tags.length > 0 && (
            <div className="card stack stack-sm">
              <h2 className="h5">Popular tags</h2>
              <div className="chip-group">{tags.map(t => <Link key={t.tag} href={href(current, { tag: t.tag, page: undefined })} className={`chip ${tag === t.tag ? 'is-active' : ''}`}>#{t.tag} <span className="tiny">{t.uses}</span></Link>)}</div>
            </div>
          )}
          <div className="card stack stack-sm">
            <h2 className="h5">Community guidelines</h2>
            <ul className="small muted stack stack-sm" style={{ paddingLeft: 18, margin: 0 }}>
              <li>Search before asking; link related threads.</li>
              <li>No personal data, exam leaks or cheating requests.</li>
              <li>Accept the answer that solved your question.</li>
              <li>Report anything harmful; moderators review every report.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
