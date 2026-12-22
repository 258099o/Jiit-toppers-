import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3, BookOpen, BriefcaseBusiness, ExternalLink, FileText, Megaphone, MessageSquareQuote } from 'lucide-react';
import { ApplicationBoard } from '@/components/careers/application-board';
import { ExperienceForm } from '@/components/careers/experience-form';
import { ResumeManager } from '@/components/careers/resume-manager';
import { OfficialJiitLinks } from '@/components/official-jiit-links';
import { PlacementsAnalytics } from '@/components/placements-analytics';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { EmptyState, PageHeader, SourceLine, TrustBadge, formatDate } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { loadApprovedExperiences, loadOpportunities } from '@/lib/server/careers';

export const metadata: Metadata = {
  title: 'Careers',
  description: 'Sourced JIIT placement statistics, a private application tracker, resume versions, moderated interview experiences and verified opportunities.',
};
export const dynamic = 'force-dynamic';

const TABS = ['placements', 'applications', 'resumes', 'experiences', 'opportunities', 'prep'] as const;
type Tab = (typeof TABS)[number];

const OUTCOME: Record<string, string> = { SELECTED: 'Selected', NOT_SELECTED: 'Not selected', IN_PROCESS: 'In process', DID_NOT_PROCEED: 'Did not proceed' };

const PREP = [
  { title: 'LeetCode', href: 'https://leetcode.com/problemset/', note: 'Practice DSA problems, with company-tagged lists.' },
  { title: 'Striver’s A2Z DSA sheet', href: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2', note: 'A structured topic-by-topic DSA roadmap.' },
  { title: 'NeetCode roadmap', href: 'https://neetcode.io/roadmap', note: 'Pattern-based problem roadmap with video solutions.' },
  { title: 'GeeksforGeeks interview corner', href: 'https://www.geeksforgeeks.org/company-preparation/', note: 'Company-wise questions and CS fundamentals.' },
  { title: 'CS fundamentals (OS, DBMS, CN)', href: 'https://www.geeksforgeeks.org/last-minute-notes-lmns/', note: 'Last-minute notes for core subjects asked in interviews.' },
  { title: 'System design primer', href: 'https://github.com/donnemartin/system-design-primer', note: 'Open-source guide to designing large systems.' },
];

export default async function CareersPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'placements';
  const query = q?.trim().slice(0, 80) || undefined;
  const viewer = await getViewer();
  const signedIn = Boolean(viewer.user);
  const [experiences, opportunities] = await Promise.all([loadApprovedExperiences(query), loadOpportunities()]);
  const gate = (next: string, feature: string) => <ViewerGate viewer={viewer} next={next} feature={feature} />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Careers"
        title={<>From first application <span className="serif grad-text">to offer</span></>}
        lead="Placement numbers come only from published, linked sources. Your applications and resumes are private to your account."
        actions={<Link href="/careers?tab=applications" className="btn btn-brand"><BriefcaseBusiness size={16} aria-hidden="true" /> Track applications</Link>}
      />

      <UrlTabs<Tab>
        idPrefix="careers"
        label="Careers sections"
        initial={initial}
        options={[
          { value: 'placements', label: 'Placement stats', icon: <BarChart3 size={15} /> },
          { value: 'applications', label: 'Applications', icon: <BriefcaseBusiness size={15} /> },
          { value: 'resumes', label: 'Resumes', icon: <FileText size={15} /> },
          { value: 'experiences', label: 'Experiences', icon: <MessageSquareQuote size={15} /> },
          { value: 'opportunities', label: 'Opportunities', icon: <Megaphone size={15} /> },
          { value: 'prep', label: 'Prep', icon: <BookOpen size={15} /> },
        ]}
        panels={{
          placements: <PlacementsAnalytics />,
          applications: signedIn ? <ApplicationBoard /> : gate('/careers?tab=applications', 'applications'),
          resumes: signedIn ? <ResumeManager /> : gate('/careers?tab=resumes', 'resume versions'),
          experiences: (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <div className="stack">
                <form className="row" role="search" action="/careers">
                  <input type="hidden" name="tab" value="experiences" />
                  <label className="sr-only" htmlFor="experience-search">Search experiences</label>
                  <input id="experience-search" className="input" name="q" defaultValue={query} placeholder="Search by company, role or headline" style={{ flex: 1 }} />
                  <button className="btn btn-secondary" type="submit">Search</button>
                </form>
                {!experiences ? (
                  <EmptyState icon={MessageSquareQuote} title="Experiences are unavailable" description="The database is not reachable on this deployment." />
                ) : experiences.length === 0 ? (
                  <EmptyState icon={MessageSquareQuote} title={query ? `No experiences match “${query}”` : 'No experiences published yet'} description="Shared experiences appear here once a moderator approves them." />
                ) : (
                  experiences.map(item => (
                    <article key={item.id} className="card stack stack-sm">
                      <div className="row" style={{ gap: 8 }}>
                        <strong>{item.company.name}</strong>
                        {item.role && <span className="badge">{item.role}</span>}
                        {item.year && <span className="badge">{item.year}</span>}
                        {item.outcome && <span className={`badge ${item.outcome === 'SELECTED' ? 'badge-success' : ''}`}>{OUTCOME[item.outcome] ?? item.outcome}</span>}
                        <TrustBadge trust="COMMUNITY" />
                      </div>
                      <h3>{item.title}</h3>
                      <details>
                        <summary className="small">Read experience</summary>
                        <p className="small" style={{ whiteSpace: 'pre-line', marginTop: 8 }}>{item.content}</p>
                      </details>
                      <p className="tiny muted">Shared by {item.author ? <Link href={`/community/u/${item.author.id}`}>{item.author.name ?? 'a JIIT student'}</Link> : 'a former member'} · {formatDate(item.createdAt)}</p>
                    </article>
                  ))
                )}
              </div>
              {signedIn ? <ExperienceForm /> : gate('/careers?tab=experiences', 'experience submissions')}
            </div>
          ),
          opportunities: !opportunities ? (
            <EmptyState icon={Megaphone} title="Opportunities are unavailable" description="The database is not reachable on this deployment. Check the official T&P links below." />
          ) : opportunities.length === 0 ? (
            <EmptyState icon={Megaphone} title="No open opportunities right now" description="Moderators post internships and jobs here only with a link to the original announcement." />
          ) : (
            <div className="grid grid-2">
              {opportunities.map(item => (
                <article key={item.id} className="card stack stack-sm">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="badge badge-accent">{item.kind === 'INTERNSHIP' ? 'Internship' : item.kind === 'FULL_TIME' ? 'Full-time' : 'Announcement'}</span>
                    <TrustBadge trust={item.trust} />
                    {item.deadline && <span className="badge badge-warm">Apply by {formatDate(item.deadline, { day: 'numeric', month: 'short' })}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  <p className="small muted">{[item.company, item.location].filter(Boolean).join(' · ')}</p>
                  {item.description && <p className="small" style={{ whiteSpace: 'pre-line' }}>{item.description}</p>}
                  {item.eligibility && <p className="small"><strong>Eligibility:</strong> {item.eligibility}</p>}
                  <SourceLine label={item.sourceLabel} href={item.sourceUrl} checkedAt={item.sourceCheckedAt} />
                  {item.applyUrl && <a className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }} href={item.applyUrl} target="_blank" rel="noopener noreferrer">Apply <ExternalLink size={14} aria-hidden="true" /></a>}
                </article>
              ))}
            </div>
          ),
          prep: (
            <div className="grid grid-3">
              {PREP.map(item => (
                <a key={item.href} className="card card-hover card-link stack stack-sm" href={item.href} target="_blank" rel="noopener noreferrer">
                  <strong className="row" style={{ gap: 6 }}>{item.title} <ExternalLink size={14} aria-hidden="true" /></strong>
                  <span className="small muted">{item.note}</span>
                </a>
              ))}
            </div>
          ),
        }}
      />

      <OfficialJiitLinks section="placements" title="Official placement sources" />
    </div>
  );
}
