import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { BarChart3, BriefcaseBusiness, ExternalLink, Megaphone } from 'lucide-react';
import { ApplicationBoard } from '@/components/lazy-panels';
import { ResumeManager } from '@/components/careers/resume-manager';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { EmptyState, PageHeader, formatDate } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { loadOpportunities } from '@/lib/server/careers';
import { pageMetadata } from '@/lib/site/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/careers',
    title: 'JIIT Internships, Applications and Prep',
    description: 'Private internship and job application tracker, resume versions, open opportunities and interview preparation resources for JIIT Noida.',
  }),
};
export const dynamic = 'force-dynamic';

const TABS = ['applications', 'opportunities'] as const;
type Tab = (typeof TABS)[number];
const ALIAS: Record<string, Tab> = { resumes: 'applications', prep: 'opportunities' };
type Parts = Record<Tab | 'resumes' | 'prep', ReactNode>;

const merge = (p: Parts): Record<Tab, ReactNode> => ({
  applications: (
    <div className="stack stack-lg">
      {p.applications}
      <section className="stack" aria-label="Resumes">
        <h2 className="h4 section-plaque">Resumes</h2>
        {p.resumes}
      </section>
    </div>
  ),
  opportunities: (
    <div className="stack stack-lg">
      {p.opportunities}
      <section className="stack" aria-label="Preparation">
        <h2 className="h4 section-plaque">Prepare</h2>
        {p.prep}
      </section>
    </div>
  ),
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
  if (tab === 'placements' || tab === 'experiences') {
    const query = typeof q === 'string' && q.trim() ? `&q=${encodeURIComponent(q.trim().slice(0, 80))}` : '';
    redirect(`/campus?tab=placements${query}`);
  }

  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? 'applications';
  const [viewer, opportunities] = await Promise.all([getViewer(), loadOpportunities()]);
  const signedIn = Boolean(viewer.user);
  const gate = (next: string, feature: string) => <ViewerGate viewer={viewer} next={next} feature={feature} />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Careers"
        lead="Your job applications, resumes, open opportunities and interview prep."
        actions={
          <Link href="/campus?tab=placements" className="btn btn-secondary">
            <BarChart3 size={16} aria-hidden="true" /> Campus Placements
          </Link>
        }
      />

      <UrlTabs<Tab>
        idPrefix="careers"
        label="Careers sections"
        initial={initial}
        options={[
          { value: 'applications', label: 'My applications', icon: <BriefcaseBusiness size={15} /> },
          { value: 'opportunities', label: 'Opportunities & prep', icon: <Megaphone size={15} /> },
        ]}
        panels={merge({
          applications: signedIn ? <ApplicationBoard /> : gate('/careers?tab=applications', 'applications'),
          resumes: signedIn ? <ResumeManager /> : gate('/careers?tab=resumes', 'resume versions'),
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
