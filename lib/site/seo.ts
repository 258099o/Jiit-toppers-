import { OWNER, PROJECT_LINKS } from './owner';

/** The public address of the site, used for canonical links, the sitemap and structured data. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://jiit-toppers.vercel.app').replace(/\/+$/, '');

/** Pages anyone can open, in the order search engines should value them. Personal pages are left out. */
export const PUBLIC_PAGES: { path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
  { path: '/timetable', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/mess', priority: 0.9, changeFrequency: 'daily' },
  { path: '/exams', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/academics', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/vault', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/rooms', priority: 0.8, changeFrequency: 'daily' },
  { path: '/calendar', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/campus', priority: 0.7, changeFrequency: 'daily' },
  { path: '/placements', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/hackathons', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/careers', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/hackathons', priority: 0.7, changeFrequency: 'daily' },
  { path: '/community', priority: 0.6, changeFrequency: 'daily' },
  { path: '/classroom', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/changelog', priority: 0.4, changeFrequency: 'weekly' },
  { path: '/contact', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
];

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

/**
 * Search metadata for one public page: a keyword-led title (the layout adds
 * "· JIIT Toppers"), a description, a canonical address and matching
 * link-preview text, so each page can rank on its own for what it covers.
 */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }) {
  // A title that already names the site is used as written, not suffixed twice.
  const named = title.includes('JIIT Toppers');
  const full = named ? title : `${title} · JIIT Toppers`;
  return {
    title: named ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: 'JIIT Toppers',
      locale: 'en_IN',
      title: full,
      description,
      url: path,
      images: [{ url: '/pwa/icon-512', width: 512, height: 512, alt: 'JIIT Toppers' }],
    },
    twitter: { card: 'summary', title: full, description, images: ['/pwa/icon-512'] },
  };
}
