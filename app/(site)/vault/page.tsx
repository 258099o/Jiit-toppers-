import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, FileSearch, FolderOpen, Layers, ShieldCheck, Upload } from 'lucide-react';
import { SemesterBrowser } from '@/components/study/semester-browser';
import { PersonalPyqTracker } from '@/components/personal-pyq-tracker';
import { ResourceLibrary } from '@/components/resource-library';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = {
  title: 'Study Vault',
  description: 'Moderated notes, lab files and previous-year papers shared by JIIT students, plus a personal PYQ tracker.',
};
export const dynamic = 'force-dynamic';

const TABS = ['semesters', 'browse', 'submit', 'pyqs', 'tracker'] as const;
type Tab = (typeof TABS)[number];

export default async function VaultPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; sem?: string }> }) {
  const { tab, q, sem } = await searchParams;
  const semester = Number(sem) >= 1 && Number(sem) <= 8 ? Number(sem) : 1;
  const query = typeof q === 'string' ? q.slice(0, 80) : '';
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : query ? 'browse' : 'semesters';
  const viewer = await getViewer();
  const signedIn = Boolean(viewer.user);
  const gate = (next: string) => <ViewerGate viewer={viewer} next={next} feature="shared resources" />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Study Vault"
        title={<>Notes and papers, <span className="serif grad-text">checked by people</span></>}
        lead="Google Drive resources shared by JIIT students. Every link is reviewed by a moderator before anyone sees it, and you can report anything that looks wrong."
        actions={<Link href="/vault?tab=submit" className="btn btn-brand"><Upload size={16} aria-hidden="true" /> Share a resource</Link>}
      />

      <div className="grid grid-3">
        <div className="card row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="icon-tile"><ShieldCheck size={18} aria-hidden="true" /></span><div><strong>Moderated</strong><p className="small muted">Links appear only after a moderator approves them.</p></div></div>
        <div className="card row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="icon-tile"><FolderOpen size={18} aria-hidden="true" /></span><div><strong>Links, not copies</strong><p className="small muted">Files stay in the owner&apos;s Drive; we store only the link.</p></div></div>
        <div className="card row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="icon-tile"><FileSearch size={18} aria-hidden="true" /></span><div><strong>Previous-year papers</strong><p className="small muted">Shared by students, checked by moderators, filed by semester and subject.</p></div></div>
      </div>

      <UrlTabs<Tab>
        idPrefix="vault"
        label="Study Vault sections"
        initial={initial}
        options={[
          { value: 'semesters', label: 'By semester', icon: <Layers size={15} /> },
          { value: 'browse', label: 'All shared', icon: <BookMarked size={15} /> },
          { value: 'submit', label: 'Share', icon: <Upload size={15} /> },
          { value: 'pyqs', label: 'Previous-year papers', icon: <FileSearch size={15} /> },
          { value: 'tracker', label: 'My PYQ tracker', icon: <FolderOpen size={15} /> },
        ]}
        panels={{
          semesters: signedIn ? <SemesterBrowser initialSemester={semester} /> : gate(`/vault?sem=${semester}`),
          browse: signedIn ? <div className="legacy-ui"><ResourceLibrary view="browse" initialQuery={query} /></div> : gate('/vault?tab=browse'),
          submit: signedIn ? <div className="legacy-ui"><ResourceLibrary view="submit" /></div> : gate('/vault?tab=submit'),
          pyqs: signedIn ? <div className="legacy-ui"><ResourceLibrary view="browse" initialCategory="PYQ" /></div> : gate('/vault?tab=pyqs'),
          tracker: <div className="legacy-ui"><PersonalPyqTracker /></div>,
        }}
      />
    </div>
  );
}
