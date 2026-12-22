import type { Metadata } from 'next';
import { MessBoard } from '@/components/mess/mess-board';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { weekStartOf } from '@/lib/mess/mess.mjs';
import { loadMessMenus } from '@/lib/server/mess';

export const metadata: Metadata = {
  title: 'Mess menu',
  description: 'What your JIIT hostel mess is serving today and this week.',
};
export const dynamic = 'force-dynamic';

export default async function MessPage() {
  const weekStart = weekStartOf();
  const [menus, viewer] = await Promise.all([loadMessMenus(weekStart), getViewer()]);
  const role = viewer.user?.role;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Mess menu"
        title="What's cooking today"
        lead="Today's meals and the full week for your mess, copied from the official notice by moderators. Times are India time."
      />
      <MessBoard menus={menus} weekStart={weekStart} canPublish={role === 'MODERATOR' || role === 'ADMIN'} />
    </div>
  );
}
