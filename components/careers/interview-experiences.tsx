import Link from 'next/link';
import { MessageSquareQuote } from 'lucide-react';
import { ExperienceForm } from '@/components/careers/experience-form';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { EmptyState, formatDate } from '@/components/ui/display';
import type { Viewer } from '@/lib/auth/viewer';
import type { loadApprovedExperiences } from '@/lib/server/careers';

const OUTCOME: Record<string, string> = {
  SELECTED: 'Selected',
  NOT_SELECTED: 'Not selected',
  IN_PROCESS: 'In process',
  DID_NOT_PROCEED: 'Did not proceed',
};

type Experiences = Awaited<ReturnType<typeof loadApprovedExperiences>>;

/**
 * Shared moderated interview experiences list and submission panel used across
 * Placements, Campus, and Careers views.
 */
export function InterviewExperiencesSection({
  experiences,
  query,
  viewer,
  searchAction,
  searchTab,
  gateNext,
}: {
  experiences: Experiences;
  query?: string;
  viewer: Viewer;
  searchAction: string;
  searchTab?: string;
  gateNext: string;
}) {
  const signedIn = Boolean(viewer.user);

  return (
    <div className="grid grid-2" style={{ alignItems: 'start' }}>
      <div className="stack">
        <form className="row" role="search" action={searchAction}>
          {searchTab && <input type="hidden" name="tab" value={searchTab} />}
          <label className="sr-only" htmlFor={`experience-search-${searchAction.replace(/\W+/g, '-')}`}>
            Search experiences
          </label>
          <input
            id={`experience-search-${searchAction.replace(/\W+/g, '-')}`}
            className="input"
            name="q"
            defaultValue={query}
            placeholder="Search by company, role or headline"
            style={{ flex: 1 }}
          />
          <button className="btn btn-secondary" type="submit">
            Search
          </button>
        </form>
        {!experiences ? (
          <EmptyState
            icon={MessageSquareQuote}
            title="Experiences are unavailable"
            description="The database is not reachable on this deployment."
          />
        ) : experiences.length === 0 ? (
          <EmptyState
            icon={MessageSquareQuote}
            title={query ? `No experiences match “${query}”` : 'No experiences published yet'}
            description="Shared experiences appear here once a moderator approves them."
          />
        ) : (
          experiences.map(item => (
            <article key={item.id} className="card stack stack-sm">
              <div className="row" style={{ gap: 8 }}>
                <strong>{item.company.name}</strong>
                {item.role && <span className="badge">{item.role}</span>}
                {item.year && <span className="badge">{item.year}</span>}
                {item.outcome && (
                  <span className={`badge ${item.outcome === 'SELECTED' ? 'badge-success' : ''}`}>
                    {OUTCOME[item.outcome] ?? item.outcome}
                  </span>
                )}
              </div>
              <h3>{item.title}</h3>
              <details>
                <summary className="small">Read experience</summary>
                <p className="small" style={{ whiteSpace: 'pre-line', marginTop: 8 }}>
                  {item.content}
                </p>
              </details>
              <p className="tiny muted">
                Shared by{' '}
                {item.author ? (
                  <Link href={`/community/u/${item.author.id}`}>
                    {item.author.name ?? 'a JIIT student'}
                  </Link>
                ) : (
                  'a former member'
                )}{' '}
                · {formatDate(item.createdAt)}
              </p>
            </article>
          ))
        )}
      </div>
      {signedIn ? (
        <ExperienceForm />
      ) : (
        <ViewerGate viewer={viewer} next={gateNext} feature="experience submissions" />
      )}
    </div>
  );
}
