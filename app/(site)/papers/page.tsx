import type { Metadata } from 'next';
import Link from 'next/link';
import { FileSearch, Upload } from 'lucide-react';
import { PaperFinder } from '@/components/vault/paper-finder';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { studentDb } from '@/lib/db/as-student';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { pageMetadata } from '@/lib/site/seo';
import { queryVault } from '@/lib/vault/query.mjs';
import { readPaperFilters } from '@/lib/vault/papers.mjs';

export const metadata: Metadata = pageMetadata({
  path: '/papers',
  title: 'JIIT Past Papers (PYQs) by Subject and Year',
  description: 'Find JIIT Noida previous-year question papers by subject, semester, year and exam. Preview, download, or share one of your own.',
});
export const dynamic = 'force-dynamic';

export default async function PapersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [viewer, params, index] = await Promise.all([getViewer(), searchParams, loadVaultIndex()]);
  const user = viewer.user;
  const filters = readPaperFilters(params);
  // Visitors see the curated, link-shared papers; private Drive files need an account.
  const papers = (user ? index.items : index.open).filter(item => item.kind === 'PYQ');
  const result = queryVault(papers, { ...filters, sort: filters.sort ?? (filters.q ? 'relevant' : 'year') });
  const ids = result.items.map(item => item.id);
  const voted = user && ids.length
    ? await studentDb(user.id).vaultVote.findMany({ where: { userId: user.id, itemId: { in: ids } }, select: { itemId: true } }).then(rows => rows.map(row => row.itemId)).catch(() => [])
    : [];
  const share = user ? '/vault?tab=submit&type=PYQ' : `/sign-in?next=${encodeURIComponent('/vault?tab=submit&type=PYQ')}`;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Past papers"
        lead={papers.length ? `${papers.length.toLocaleString('en-IN')} previous-year papers for JIIT Noida, by subject, semester and year.` : 'Previous-year papers for JIIT Noida, by subject, semester and year.'}
        actions={<Link href={share} className="btn btn-brand"><Upload size={16} aria-hidden="true" /> Share a paper</Link>}
      />
      {!index.complete && <div className="notice notice-warning" role="status"><div><strong>Part of the library could not be loaded.</strong><p className="small">Some papers may be missing for a moment.</p></div></div>}
      {papers.length === 0 ? (
        <EmptyState icon={FileSearch} title="No past papers yet" description="Be the first to share one. You get the credit next to it.">
          <Link className="btn btn-brand" href={share}>Share a paper</Link>
        </EmptyState>
      ) : (
        <PaperFinder filters={filters} result={result} voted={voted} signedIn={Boolean(user)} mySemester={user?.currentSemester ?? null} />
      )}
      {!user && papers.length > 0 && <p className="small muted on-sky"><Link href={`/sign-in?next=${encodeURIComponent('/papers')}`}>Sign in</Link> to also see papers other students shared, and to keep saved papers on every device.</p>}
    </div>
  );
}
