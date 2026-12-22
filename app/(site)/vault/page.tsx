import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, ExternalLink, FileSearch, FolderOpen, ShieldCheck, Upload } from 'lucide-react';
import { PersonalPyqTracker } from '@/components/personal-pyq-tracker';
import { PyqDiscovery } from '@/components/pyq-discovery';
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

const TABS = ['browse', 'submit', 'pyqs', 'tracker'] as const;
type Tab = (typeof TABS)[number];

export default async function VaultPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'browse';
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
        <div className="card row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="icon-tile"><FileSearch size={18} aria-hidden="true" /></span><div><strong>Previous-year papers</strong><p className="small muted">We link to PYQJIIT rather than mirroring its archive.</p></div></div>
      </div>

      <UrlTabs<Tab>
        idPrefix="vault"
        label="Study Vault sections"
        initial={initial}
        options={[
          { value: 'browse', label: 'Browse', icon: <BookMarked size={15} /> },
          { value: 'submit', label: 'Share', icon: <Upload size={15} /> },
          { value: 'pyqs', label: 'Previous-year papers', icon: <FileSearch size={15} /> },
          { value: 'tracker', label: 'My PYQ tracker', icon: <FolderOpen size={15} /> },
        ]}
        panels={{
          browse: signedIn ? <div className="legacy-ui"><ResourceLibrary view="browse" /></div> : gate('/vault'),
          submit: signedIn ? <div className="legacy-ui"><ResourceLibrary view="submit" /></div> : gate('/vault?tab=submit'),
          pyqs: (
            <div className="stack">
              <div className="card card-gradient row-between">
                <div><strong>PYQJIIT</strong><p className="small muted">An independent archive of JIIT previous-year papers, run by a student. Opens in a new tab.</p></div>
                <a className="btn btn-secondary" href="https://pyqjiit.rushilk.dev/" target="_blank" rel="noopener noreferrer">Open PYQJIIT <ExternalLink size={15} aria-hidden="true" /></a>
              </div>
              <div className="legacy-ui"><PyqDiscovery /></div>
            </div>
          ),
          tracker: <div className="legacy-ui"><PersonalPyqTracker /></div>,
        }}
      />
    </div>
  );
}
