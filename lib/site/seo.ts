import { OWNER, PROJECT_LINKS } from './owner';
import { OG_IMAGE, PUBLIC_PAGES, SITE_URL, buildLlmsFullTxt, buildLlmsTxt } from './seo-manifest.mjs';

export { OG_IMAGE, PUBLIC_PAGES, SITE_URL, buildLlmsFullTxt, buildLlmsTxt };

/** Structured data for search engines: the site, who runs it, and the Android app. */
export function siteJsonLd() {
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'JIIT Toppers',
      alternateName: ['JIIT Topper', 'JIITToppers'],
      description: 'A student-built workspace for JIIT Noida: attendance, timetable, mess menu, exam dates, notes, free rooms and placements in one place.',
      inLanguage: 'en-IN',
      publisher: { '@id': `${SITE_URL}/#org` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#org`,
      name: 'JIIT Toppers',
      url: SITE_URL,
      email: OWNER.email,
      logo: `${SITE_URL}/pwa/icon-512`,
      sameAs: PROJECT_LINKS.map(link => link.href),
      founder: { '@type': 'Person', name: OWNER.name, sameAs: [OWNER.linkedin, OWNER.github] },
    },
    {
      '@type': 'SoftwareApplication',
      name: 'JIIT Toppers',
      operatingSystem: 'Android, Web',
      applicationCategory: 'EducationalApplication',
      url: SITE_URL,
      downloadUrl: `${SITE_URL}/downloads/jiit-toppers.apk`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: { '@id': `${SITE_URL}/#org` },
    },
  ];
  // Escapes "<" so the payload can never close the script tag.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** Tells search engines where a page sits, matching the trail shown on it. */
export function trailJsonLd(trail: { label: string; href?: string }[], path: string) {
  const itemListElement = trail.map(({ label, href }, index) => ({ '@type': 'ListItem', position: index + 1, name: label, item: `${SITE_URL}${href ?? path}` }));
  return JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement }).replace(/</g, '\\u003c');
}

/**
 * Search & Open Graph metadata for one public page: a keyword-led title (the layout adds
 * "Â· JIIT Toppers"), a description, a canonical address and matching
 * link-preview card so every shared link shows rich Open Graph & Twitter metadata.
 */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }) {
  // A title that already names the site is used as written, not suffixed twice.
  const named = title.includes('JIIT Toppers');
  const full = named ? title : `${title} Â· JIIT Toppers`;
  return {
    title: named ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website' as const,
      siteName: 'JIIT Toppers',
      locale: 'en_IN',
      title: full,
      description,
      url: path,
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image' as const,
      title: full,
      description,
      images: [OG_IMAGE],
    },
  };
}
