import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MessagesSquare, Upload } from 'lucide-react';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { VaultFileList } from '@/components/vault/file-list';
import { getViewer } from '@/lib/auth/viewer';
import { prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { branchByCode } from '@/lib/study/branches.mjs';
import { VAULT_KIND_LABEL } from '@/lib/vault/classify.mjs';
import { subjectShelf, type VaultItem } from '@/lib/vault/query.mjs';

export const metadata: Metadata = { title: 'Subject files', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Past papers read best year by year; everything else is one list. */
function byYear(items: VaultItem[]) {
  const years = new Map<string, VaultItem[]>();
  for (const item of items) years.set(item.year ? String(item.year) : 'Year not given', [...(years.get(item.year ? String(item.year) : 'Year not given') ?? []), item]);
  return [...years];
}

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  const back = <Link href="/vault" className="btn btn-ghost btn-sm"><ArrowLeft size={15} aria-hidden="true" /> Study Vault</Link>;
  if (!viewer.user) {
    return (
      <div className="container stack stack-lg">
        <PageHeader title="Subject files" />
        <ViewerGate viewer={viewer} next={`/vault/subject/${encodeURIComponent(slug)}`} feature="study files" action="open this subject" />
      </div>
    );
  }

  const index = await loadVaultIndex();
  const shelf = subjectShelf(index.items, slug);
  if (!shelf) {
    // A missing subject and a library that could not be read are different things.
    if (index.complete) notFound();
    return <div className="container stack stack-lg"><PageHeader title="Subject files" actions={back} /><div className="notice notice-danger" role="alert"><div><strong>The library could not be reached.</strong><p className="small">Try again in a moment.</p></div></div></div>;
  }
  const ids = shelf.groups.flatMap(group => group.items.map(item => item.id));
  const voted = await prisma.vaultVote.findMany({ where: { userId: viewer.user.id, itemId: { in: ids } }, select: { itemId: true } }).then(rows => rows.map(row => row.itemId)).catch(() => []);
  const facts = [
    shelf.code,
    shelf.semesters.length ? `Semester ${shelf.semesters.join(', ')}` : null,
    shelf.branches.length && shelf.branches.length <= 5 ? shelf.branches.map(code => branchByCode(code)?.short ?? code).join(', ') : null,
    `${shelf.total} ${shelf.total === 1 ? 'file' : 'files'}`,
  ].filter(Boolean);

  return (
    <div className="container stack stack-lg">
      <PageHeader title={shelf.name} lead={facts.join(', ')} actions={<>{back}<Link href="/vault?tab=submit" className="btn btn-secondary btn-sm"><Upload size={15} aria-hidden="true" /> Share a file</Link><Link href="/community" className="btn btn-secondary btn-sm"><MessagesSquare size={15} aria-hidden="true" /> Ask a question</Link></>} />
      {shelf.groups.length > 1 && (
        <nav className="chip-group" aria-label="Jump to">
          {shelf.groups.map(group => <a key={group.kind} className="chip" href={`#${group.kind.toLowerCase()}`}>{VAULT_KIND_LABEL[group.kind]}<span className="chip-count">{group.items.length}</span></a>)}
        </nav>
      )}
      {shelf.groups.map(group => (
        <section key={group.kind} id={group.kind.toLowerCase()} className="card stack stack-sm vault-year" aria-labelledby={`${group.kind}-title`}>
          <h2 className="h4" id={`${group.kind}-title`}>{VAULT_KIND_LABEL[group.kind]}</h2>
          {group.kind === 'PYQ'
            ? byYear(group.items).map(([year, items]) => <div key={year} className="stack stack-sm"><h3 className="h5">{year}</h3><VaultFileList items={items} voted={voted} hideSubject label={`Papers, ${year}`} /></div>)
            : <VaultFileList items={group.items} voted={voted} hideSubject label={VAULT_KIND_LABEL[group.kind]} />}
        </section>
      ))}
    </div>
  );
}
