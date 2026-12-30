import './mess.css';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { pageMetadata } from '@/lib/site/seo';
import { MessBoard } from '@/components/mess/mess-board';
import { CafeMenuBoard } from '@/components/mess/cafe-menu-board';
import { CampusCuisineTabs, type CuisineTab } from '@/components/mess/campus-cuisine-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { weekStartOf } from '@/lib/mess/mess.mjs';
import { CAFE_MENU_SECTIONS } from '@/lib/mess/cafe-menu.mjs';
import { loadMessMenus } from '@/lib/server/mess';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/mess',
    title: 'Campus Cuisine · JIIT Daily Mess & Annapurna Cafe',
    description: 'What the JIIT Noida Annapurna mess is serving today and this week, plus the complete campus cafe menu with snacks, chaat, beverages, and student prices.',
  }),
};
export const dynamic = 'force-dynamic';

export default async function MessPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const weekStart = weekStartOf();
  const [menus, viewer, sp] = await Promise.all([loadMessMenus(weekStart), getViewer(), searchParams]);
  const role = viewer.user?.role;
  const initialTab: CuisineTab = sp?.tab === 'cafe' ? 'cafe' : 'mess';
  const cafeCount = CAFE_MENU_SECTIONS.reduce((n, s) => n + s.items.length, 0);

  return (
    <div className="container stack stack-lg">
      <Suspense fallback={<div className="skeleton" style={{ height: 220 }} aria-hidden="true" />}>
        <CampusCuisineTabs
          initial={initialTab}
          cafeCount={cafeCount}
          messPanel={<MessBoard menus={menus} weekStart={weekStart} canPublish={role === 'MODERATOR' || role === 'ADMIN'} />}
          cafePanel={<CafeMenuBoard />}
        />
      </Suspense>
    </div>
  );
}
