import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { BookMarked, FileSearch, Layers, Upload } from 'lucide-react';
import { SemesterBrowser } from '@/components/study/semester-browser';
import { PersonalPyqTracker } from '@/components/personal-pyq-tracker';
import { ResourceLibrary } from '@/components/lazy-panels';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { branchByCode } from '@/lib/study/branches.mjs';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/vault',
    title: 'JIIT Notes and Previous-Year Papers (PYQs)',
    description: 'Notes, lab files and previous-year question papers (PYQs) shared by JIIT Noida students, sorted by semester and checked by moderators.',
  }),
};
export const dynamic = 'force-dynamic';

const TABS = ['semesters', 'browse', 'pyqs'] as const;
type Tab = (typeof TABS)[number];
const ALIAS: Record<string, Tab> = { submit: 'browse', tracker: 'pyqs' };
const merge = (p: Record<Tab | 'submit' | 'tracker', ReactNode>, sharing: boolean): Record<Tab, ReactNode> => ({
  semesters: p.semesters,
  browse: <div className="stack stack-lg">{p.browse}<details className="card" open={sharing}><summary className="strong">Share a resource</summary><div style={{ marginTop: 12 }}>{p.submit}</div></details></div>,
  pyqs: <div className="stack stack-lg">{p.pyqs}<section className="stack" aria-label="My PYQ tracker"><h2 className="h4">My PYQ tracker</h2>{p.tracker}</section></div>,
});

export default async function VaultPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; sem?: string }> }) {
  const { tab, q, sem } = await searchParams;
  const viewer = await getViewer();
  const profileSem = viewer.user?.currentSemester && viewer.user.currentSemester <= 8 ? viewer.user.currentSemester : null;
  const semester = Number(sem) >= 1 && Number(sem) <= 8 ? Number(sem) : profileSem ?? 1;
  const branch = viewer.user?.branch ? branchByCode(viewer.user.branch.code) : null;
  const query = typeof q === 'string' ? q.slice(0, 80) : '';
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? (query ? 'browse' : 'semesters');
  const signedIn = Boolean(viewer.user);
  const gate = (next: string) => <ViewerGate viewer={viewer} next={next} feature="shared resources" />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Study Vault"
        lead="Notes and previous-year papers by semester, checked by moderators."
        actions={<Link href="/vault?tab=submit" className="btn btn-brand"><Upload size={16} aria-hidden="true" /> Share a resource</Link>}
      />


      <UrlTabs<Tab>
        idPrefix="vault"
        label="Study Vault sections"
        initial={initial}
        options={[
          { value: 'semesters', label: 'By semester', icon: <Layers size={15} /> },
          { value: 'browse', label: 'All shared', icon: <BookMarked size={15} /> },
          { value: 'pyqs', label: 'Past papers', icon: <FileSearch size={15} /> },
        ]}
        panels={merge({
          semesters: signedIn ? <SemesterBrowser initialSemester={semester} mySemester={profileSem} branch={branch ? { code: branch.code, short: branch.short } : null} /> : gate(`/vault?sem=${semester}`),
          browse: signedIn ? <div className="legacy-ui"><ResourceLibrary view="browse" initialQuery={query} /></div> : gate('/vault?tab=browse'),
          submit: signedIn ? <div className="legacy-ui"><ResourceLibrary view="submit" /></div> : gate('/vault?tab=submit'),
          pyqs: signedIn ? <div className="legacy-ui"><ResourceLibrary view="browse" initialCategory="PYQ" /></div> : gate('/vault?tab=pyqs'),
          tracker: <div className="legacy-ui"><PersonalPyqTracker /></div>,
        }, tab === 'submit')}
      />
    </div>
  );
}
