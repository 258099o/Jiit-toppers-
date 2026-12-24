import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import type { ReactNode } from 'react';
import { CalendarDays, ExternalLink, Globe, Megaphone, Trophy, Users } from 'lucide-react';
import { HackathonDashboard } from '@/components/lazy-panels';
import { EmptyState, PageHeader, formatDate } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { loadCampus } from '@/lib/server/campus';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/campus',
    title: 'JIIT Noida Events, Clubs and Hackathons',
    description: 'What is happening at JIIT Noida: campus announcements, upcoming events, student clubs and hackathons in one place.',
  }),
};
export const dynamic = 'force-dynamic';

const TABS = ['updates', 'clubs', 'hackathons'] as const;
type Tab = (typeof TABS)[number];
const ALIAS: Record<string, Tab> = { announcements: 'updates', events: 'updates' };
const merge = (p: Record<Exclude<Tab, 'updates'> | 'announcements' | 'events', ReactNode>): Record<Tab, ReactNode> => ({
  updates: <div className="stack stack-lg"><section className="stack" aria-label="Events"><h2 className="h4 section-plaque">Events</h2>{p.events}</section><section className="stack" aria-label="Announcements"><h2 className="h4 section-plaque">Announcements</h2>{p.announcements}</section></div>,
  clubs: p.clubs,
  hackathons: p.hackathons,
});

const when = (start: Date | null, end: Date | null) => {
  if (!start) return 'Date to be announced';
  const day = formatDate(start, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return end ? `${day} – ${formatDate(end, end.toDateString() === start.toDateString() ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' })}` : day;
};

export default async function CampusPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? 'updates';
  const data = await loadCampus();
  const unavailable = <EmptyState icon={Megaphone} title="Campus updates are unavailable" description="The database is not reachable on this deployment. The official JIIT links below always work." />;

  const clubGroups = new Map<string, NonNullable<typeof data>['clubs']>();
  for (const club of data?.clubs ?? []) clubGroups.set(club.category, [...(clubGroups.get(club.category) ?? []), club]);

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Campus"
        lead="What’s happening on campus: events, news, clubs and hackathons."
      />

      <UrlTabs<Tab>
        idPrefix="campus"
        label="Campus sections"
        initial={initial}
        options={[
          { value: 'updates', label: 'Events & news', icon: <CalendarDays size={15} /> },
          { value: 'clubs', label: 'Clubs', icon: <Users size={15} /> },
          { value: 'hackathons', label: 'Hackathons', icon: <Trophy size={15} /> },
        ]}
        panels={merge({
          hackathons: <HackathonDashboard externalQuery={typeof q === 'string' ? q.slice(0, 80) : ''} />,
          announcements: !data ? unavailable : data.announcements.length === 0 ? (
            <EmptyState icon={Megaphone} title="No announcements published yet" description="Moderators publish notices here with a link to the original source." />
          ) : (
            <div className="stack">
              {data.announcements.map(item => (
                <article key={item.id} id={`announcement-${item.id}`} className="card stack stack-sm" style={{ scrollMarginTop: 96 }}>
                  <div className="row" style={{ gap: 8 }}>
                    {item.campus && <span className="badge">{item.campus.name}</span>}
                    {item.publishedAt && <span className="tiny muted">{formatDate(item.publishedAt)}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  <p className="small" style={{ whiteSpace: 'pre-line' }}>{item.content}</p>
                </article>
              ))}
            </div>
          ),
          events: !data ? unavailable : data.events.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No upcoming events listed" description="Club and university events appear here once a moderator adds them." />
          ) : (
            <div className="grid grid-2">
              {data.events.map(item => (
                <article key={item.id} className="card stack stack-sm">
                  <div className="row" style={{ gap: 8 }}>
                    {item.category && <span className="badge badge-accent">{item.category}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  <p className="small muted">{[when(item.startsAt, item.endsAt), item.venue, item.campus?.name].filter(Boolean).join(' · ')}</p>
                  {item.description && <p className="small" style={{ whiteSpace: 'pre-line' }}>{item.description}</p>}
                </article>
              ))}
            </div>
          ),
          clubs: !data ? unavailable : data.clubs.length === 0 ? (
            <EmptyState icon={Users} title="No clubs listed yet" description="Student clubs are added by moderators with links to their official pages." />
          ) : (
            <div className="stack stack-lg">
              {[...clubGroups.entries()].map(([category, clubs]) => (
                <section key={category} className="stack" aria-labelledby={`clubs-${category}`}>
                  <h2 id={`clubs-${category}`} className="h5">{category}</h2>
                  <div className="grid grid-3">
                    {clubs.map(club => (
                      <article key={club.id} className="card stack stack-sm">
                        <div className="row-between"><strong>{club.name}</strong></div>
                        <p className="small muted">{club.description}</p>
                        <div className="row" style={{ gap: 6 }}>
                          {club.websiteUrl && <a className="btn btn-ghost btn-xs" href={club.websiteUrl} target="_blank" rel="noopener noreferrer"><Globe size={13} aria-hidden="true" /> Website</a>}
                          {club.instagramUrl && <a className="btn btn-ghost btn-xs" href={club.instagramUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden="true" /> Instagram</a>}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ),
        })}
      />

    </div>
  );
}
