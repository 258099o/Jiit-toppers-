import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BarChart3, BriefcaseBusiness, ExternalLink, Megaphone } from 'lucide-react';
import { ApplicationBoard, PlacementsAnalytics } from '@/components/lazy-panels';
import { InterviewExperiencesSection } from '@/components/careers/interview-experiences';
import { ResumeManager } from '@/components/careers/resume-manager';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { EmptyState, PageHeader, formatDate } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { loadApprovedExperiences, loadOpportunities } from '@/lib/server/careers';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/careers',
    title: 'JIIT Placements, Internships and Interview Experiences',
    description: 'JIIT Noida placement information, a private application tracker, resume versions, interview experiences from students and open opportunities.',
  }),
};
export const dynamic = 'force-dynamic';

const TABS = ['placements', 'applications', 'opportunities'] as const;
type Tab = (typeof TABS)[number];
/** Older links to tabs that were merged. */
const ALIAS: Record<string, Tab> = { experiences: 'placements', resumes: 'applications', prep: 'opportunities' };
type Parts = Record<Tab | 'resumes' | 'experiences' | 'prep', ReactNode>;
/** Related sections share a tab. */
const merge = (p: Parts): Record<Tab, ReactNode> => ({
  placements: <div className="stack stack-lg">{p.placements}<section className="stack" aria-label="Interview experiences"><h2 className="h4 section-plaque">Interview experiences</h2>{p.experiences}</section></div>,
  applications: <div className="stack stack-lg">{p.applications}<section className="stack" aria-label="Resumes"><h2 className="h4">Resumes</h2>{p.resumes}</section></div>,
  opportunities: <div className="stack stack-lg">{p.opportunities}<section className="stack" aria-label="Preparation"><h2 className="h4">Prepare</h2>{p.prep}</section></div>,
});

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
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? 'placements';
  const query = q?.trim().slice(0, 80) || undefined;
  const viewer = await getViewer();
  const signedIn = Boolean(viewer.user);
  const [experiences, opportunities] = await Promise.all([loadApprovedExperiences(query), loadOpportunities()]);
  const gate = (next: string, feature: string) => <ViewerGate viewer={viewer} next={next} feature={feature} />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Careers"
        lead="Placement stats, your applications and open opportunities."
        actions={<Link href="/careers?tab=applications" className="btn btn-brand"><BriefcaseBusiness size={16} aria-hidden="true" /> Track applications</Link>}
      />

      <UrlTabs<Tab>
        idPrefix="careers"
        label="Careers sections"
        initial={initial}
        options={[
          { value: 'placements', label: 'Placements', icon: <BarChart3 size={15} /> },
          { value: 'applications', label: 'My applications', icon: <BriefcaseBusiness size={15} /> },
          { value: 'opportunities', label: 'Opportunities', icon: <Megaphone size={15} /> },
        ]}
        panels={merge({
          placements: <PlacementsAnalytics />,
          applications: signedIn ? <ApplicationBoard /> : gate('/careers?tab=applications', 'applications'),
          resumes: signedIn ? <ResumeManager /> : gate('/careers?tab=resumes', 'resume versions'),
          experiences: (
            <InterviewExperiencesSection
              experiences={experiences}
              query={query}
              viewer={viewer}
              searchAction="/careers"
              searchTab="placements"
              gateNext="/careers?tab=experiences"
            />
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
                    {item.deadline && <span className="badge badge-warm">Apply by {formatDate(item.deadline, { day: 'numeric', month: 'short' })}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  <p className="small muted">{[item.company, item.location].filter(Boolean).join(' · ')}</p>
                  {item.description && <p className="small" style={{ whiteSpace: 'pre-line' }}>{item.description}</p>}
                  {item.eligibility && <p className="small"><strong>Eligibility:</strong> {item.eligibility}</p>}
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
        })}
      />

    </div>
  );
}
