import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site/seo';

/**
 * Crawl the public pages, /sitemap.xml, and /llms.txt; keep personal pages,
 * moderation and the API out of search results.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/llms.txt', '/llms-full.txt', '/sitemap.xml', '/BingSiteAuth.xml'],
      disallow: ['/api/', '/admin', '/account', '/settings', '/notifications', '/dashboard', '/sign-in'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
