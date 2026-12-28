import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { DriveLibraryAdmin } from '@/components/admin/drive-library';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = { title: 'Drive library', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function DriveAdminPage({ searchParams }: { searchParams: Promise<{ drive?: string }> }) {
  const [viewer, { drive }] = await Promise.all([getViewer(), searchParams]);
  const role = viewer.user?.role;
  return (
    <div className="container stack stack-lg">
      <PageHeader title="Drive library" lead="Choose which Google Drive folders students see in the Study Vault, and correct how files are filed." actions={<Link href="/admin" className="btn btn-ghost btn-sm"><ArrowLeft size={15} aria-hidden="true" /> Moderation</Link>} />
      {!viewer.user ? (
        <ViewerGate viewer={viewer} next="/admin/drive" feature="moderation tools" />
      ) : role !== 'ADMIN' && role !== 'MODERATOR' ? (
        <div className="notice notice-warning" role="alert"><ShieldAlert size={18} aria-hidden="true" /><div><strong>This page is for moderators.</strong><p className="small">Your account does not have access.</p></div></div>
      ) : (
        <DriveLibraryAdmin admin={role === 'ADMIN'} result={typeof drive === 'string' ? drive : null} />
      )}
    </div>
  );
}
