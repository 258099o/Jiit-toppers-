import type { MetadataRoute } from 'next';
import { EVENTS } from '@/lib/calendar/events.mjs';
import { PUBLIC_PAGES, SITE_URL } from '@/lib/site/seo';
import { STUDY_CATALOG } from '@/lib/study/catalog.mjs';
import { subjectSlug } from '@/lib/vault/query.mjs';

/** Public pages for search engines. Personal pages (dashboard, account, settings) are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const subjects = [...new Set(STUDY_CATALOG.filter(entry => entry.links?.length).map(entry => subjectSlug(entry.name)))];
  return [...PUBLIC_PAGES.map(page => ({
    url: `${SITE_URL}${page.path === '/' ? '' : page.path}`,
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  })), ...subjects.map(slug => ({ url: `${SITE_URL}/vault/subject/${slug}`, lastModified, changeFrequency: 'weekly' as const, priority: 0.6 })), ...EVENTS.map(event => ({ url: `${SITE_URL}/events/${event.slug}`, lastModified, changeFrequency: 'weekly' as const, priority: 0.5 }))];
}
