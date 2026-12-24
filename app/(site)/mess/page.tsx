import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import { MessBoard } from '@/components/mess/mess-board';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { weekStartOf } from '@/lib/mess/mess.mjs';
import { loadMessMenus } from '@/lib/server/mess';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/mess',
    title: 'JIIT Mess Menu: today and this week',
    description: 'What the JIIT Noida hostel mess is serving today: breakfast, lunch, snacks and dinner, plus the full weekly menu.',
  }),
};
export const dynamic = 'force-dynamic';

export default async function MessPage() {
  const weekStart = weekStartOf();
  const [menus, viewer] = await Promise.all([loadMessMenus(weekStart), getViewer()]);
  const role = viewer.user?.role;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Mess menu"
        lead="Today's meals and the week's menu."
      />
      <MessBoard menus={menus} weekStart={weekStart} canPublish={role === 'MODERATOR' || role === 'ADMIN'} />
    </div>
  );
}
