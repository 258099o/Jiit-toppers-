import type { Metadata, Viewport } from 'next';
import { Cinzel, Inter } from 'next/font/google';
import { themeInitScript } from '@/lib/site/theme-script';
import { introInitScript } from '@/lib/site/intro-script';
import { OG_IMAGE, SITE_URL } from '@/lib/site/seo';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans-loaded',
  display: 'swap',
});

// Headings and place names: carved-inscription capitals for the fort.
const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800', '900'],
  variable: '--font-head-loaded',
  display: 'swap',
});

const ADDITIONAL_GOOGLE_VERIFICATIONS = ['MfY8eHyixEY5-4vjgupDjc7BZ24hmAFK-spWzODRPCQ'];
const envGoogleTokens = (process.env.GOOGLE_SITE_VERIFICATION || process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '')
  .split(',')
  .map(token => token.trim())
  .filter(Boolean);
const googleVerifications = [...new Set([...envGoogleTokens, ...ADDITIONAL_GOOGLE_VERIFICATIONS])];
const bingVerification = (process.env.BING_SITE_VERIFICATION || process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION)?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'JIIT Toppers · Attendance, timetable, mess menu & exams · JIIT Noida',
    template: '%s · JIIT Toppers',
  },
  description:
    'JIIT Toppers is a free student-built app for JIIT Noida (Sector 62 and 128): attendance, timetable, mess menu, exam dates, notes, free rooms, teachers and placements in one place, on the web and Android.',
  applicationName: 'JIIT Toppers',
  keywords: ['JIIT Toppers', 'JIIT', 'JIIT Noida', 'Jaypee Institute of Information Technology', 'JIIT attendance', 'JIIT timetable', 'JIIT mess menu', 'JIIT exams', 'JIIT notes', 'JIIT 62', 'JIIT 128', 'JIIT free rooms', 'JIIT placements', 'JIIT hackathons'],
  authors: [{ name: 'Kaustubh Dua' }],
  creator: 'Kaustubh Dua',
  category: 'education',
  verification: {
    google: googleVerifications,
    ...(bingVerification ? { other: { 'msvalidate.01': bingVerification } } : {}),
  },
  appleWebApp: { capable: true, title: 'JIIT Toppers', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/brand-crest.svg', type: 'image/svg+xml' },
      { url: '/icon', sizes: '64x64', type: 'image/png' },
      { url: '/pwa/icon-192', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: ['/icon'],
    apple: [{ url: '/apple-icon', sizes: '180x180', type: 'image/png' }],
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    siteName: 'JIIT Toppers',
    locale: 'en_IN',
    url: '/',
    title: 'JIIT Toppers: your JIIT day in one place',
    description: 'Attendance, timetable, mess menu, exams, notes, free rooms, placements and hackathons for JIIT Noida students.',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JIIT Toppers: your JIIT day in one place',
    description: 'Attendance, timetable, mess menu, exams, notes, placements and hackathons for JIIT Noida students.',
    images: [OG_IMAGE],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf4e4' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1828' },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${cinzel.variable}`} data-theme="light" suppressHydrationWarning>
      <head>
        {/* Static, first-party constant (no user input): applies the saved theme before paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Static constant: plays the starting screen once per visit. */}
        <script dangerouslySetInnerHTML={{ __html: introInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
