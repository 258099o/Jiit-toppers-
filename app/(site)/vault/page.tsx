import '@/components/study/workbench.css';
import './vault.css';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { BookMarked, FileSearch, Layers, LibraryBig, Upload } from 'lucide-react';
import { PersonalPyqTracker } from '@/components/personal-pyq-tracker';
import { ResourceLibrary } from '@/components/lazy-panels';
import { LibraryExplorer } from '@/components/vault/library-explorer';
import { SubjectFinder } from '@/components/vault/subject-finder';
import { ShareForm } from '@/components/vault/share-form';
import { TopSharers } from '@/components/vault/top-sharers';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { popularSubjects } from '@/lib/server/vault-popular';
import { branchByCode } from '@/lib/study/branches.mjs';
import { STUDY_CATALOG } from '@/lib/study/catalog.mjs';
import { subjectCards } from '@/lib/vault/query.mjs';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/vault',
    title: 'JIIT Notes and Previous-Year Papers (PYQs)',
    description: 'Notes, lab files and previous-year question papers (PYQs) shared by JIIT Noida students, sorted by semester and checked by moderators.',
  }),
};
export const dynamic = 'force-dynamic';

const SUBJECT_OPTIONS = STUDY_CATALOG.map(({ code, name, semester }) => ({ code, name, semester }));
const TABS = ['semesters', 'library', 'pyqs', 'browse'] as const;
type Tab = (typeof TABS)[number];
const ALIAS: Record<string, Tab> = { submit: 'browse', tracker: 'pyqs' };
const merge = (p: Record<Tab | 'submit' | 'tracker', ReactNode>, sharing: boolean): Record<Tab, ReactNode> => ({
  library: p.library,
  semesters: p.semesters,
  browse: <div className="stack stack-lg">{p.browse}<details className="card" open={sharing}><summary className="strong">Share a resource</summary><div style={{ marginTop: 12 }}>{p.submit}</div></details></div>,
  pyqs: <div className="stack stack-lg">{p.pyqs}<section className="stack" aria-label="My PYQ tracker"><h2 className="h4">My PYQ tracker</h2>{p.tracker}</section></div>,
});

/** Why a file link brought someone back here. */
const FILE_NOTICE: Record<string, [string, string]> = {
  gone: ['That file is no longer available.', 'It was removed from the library. Search below for a newer copy.'],
  'sign-in': ['Sign in to open that file.', 'Some files are kept for students with an account. Sign in, then open it again.'],
  later: ['That file could not be opened just now.', 'Please try it again in a minute.'],
};

export default async function VaultPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; sem?: string; file?: string; view?: string; type?: string; subject?: string }> }) {
  const { tab, q, sem, file, view, type, subject } = await searchParams;
  const viewer = await getViewer();
  const profileSem = viewer.user?.currentSemester && viewer.user.currentSemester <= 8 ? viewer.user.currentSemester : null;
  const semester = Number(sem) >= 1 && Number(sem) <= 8 ? Number(sem) : profileSem;
  const branch = viewer.user?.branch ? branchByCode(viewer.user.branch.code) : null;
  const query = typeof q === 'string' ? q.slice(0, 80) : '';
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? (query ? 'library' : 'semesters');
  const signedIn = Boolean(viewer.user);
  const [index, popular] = await Promise.all([loadVaultIndex(), popularSubjects()]);
  const subjects = subjectCards(signedIn ? index.items : index.open);
  const gate = (next: string) => <ViewerGate viewer={viewer} next={next} feature="study files" action="open the Study Vault" />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Study Vault"
        lead={`${index.open.length.toLocaleString('en-IN')} notes, past papers and lab files for JIIT Noida.${signedIn ? '' : ' Pick your branch and semester; no sign-in needed.'}`}
        actions={<Link href="/vault?tab=submit" className="btn btn-brand"><Upload size={16} aria-hidden="true" /> Share a resource</Link>}
      />
      {file && Object.hasOwn(FILE_NOTICE, file) && <div className="notice notice-warning" role="status"><div><strong>{FILE_NOTICE[file][0]}</strong><p className="small">{FILE_NOTICE[file][1]}</p></div></div>}

      <UrlTabs<Tab>
        idPrefix="vault"
        label="Study Vault sections"
        initial={initial}
        options={[
          { value: 'semesters', label: 'Subjects', icon: <Layers size={15} /> },
          { value: 'library', label: 'All files', icon: <LibraryBig size={15} /> },
          { value: 'pyqs', label: 'Past papers', icon: <FileSearch size={15} /> },
          { value: 'browse', label: 'Shared by students', icon: <BookMarked size={15} /> },
        ]}
        panels={merge({
          library: signedIn ? <LibraryExplorer initialQuery={query} mySemester={profileSem} /> : gate('/vault'),
          semesters: <div className="stack stack-lg"><SubjectFinder subjects={subjects} popular={popular.filter(entry => subjects.some(subject => subject.slug === entry.slug))} initialSemester={semester} mySemester={profileSem} myBranch={branch?.code ?? null} />{viewer.user && <TopSharers userId={viewer.user.id} />}</div>,
          browse: <div className="legacy-ui"><ResourceLibrary initialQuery={query} /></div>,
          submit: signedIn ? <ShareForm subjects={SUBJECT_OPTIONS} initialSubject={typeof subject === 'string' ? subject.slice(0, 120) : ''} initialCategory={type === 'PYQ' ? 'PYQ' : 'NOTE'} initialSemester={semester ?? 1} /> : gate('/vault?tab=submit'),
          pyqs: signedIn ? <LibraryExplorer kind="PYQ" mySemester={profileSem} initialView={view === 'saved' || view === 'recent' ? view : 'all'} /> : <EmptyState icon={FileSearch} title="Past papers have their own page" description="Find previous-year papers by subject, semester, year and exam. No sign-in needed."><Link className="btn btn-brand" href="/papers">See past papers</Link></EmptyState>,
          tracker: <div className="legacy-ui"><PersonalPyqTracker /></div>,
        }, tab === 'submit')}
      />
    </div>
  );
}
