import type { Metadata } from 'next';
import Link from 'next/link';
import { NotificationList } from '@/components/notifications/notification-list';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const viewer = await getViewer();
  return (
    <div className="container container-narrow stack stack-lg">
      <PageHeader eyebrow="Account" title="Notifications" lead={<>Choose what you&apos;re notified about in <Link href="/settings#notifications">settings</Link>.</>} />
      {viewer.user ? <NotificationList /> : <ViewerGate viewer={viewer} next="/notifications" feature="notifications" />}
    </div>
  );
}
