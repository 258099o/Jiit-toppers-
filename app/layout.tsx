import type { Metadata, Viewport } from 'next';
import { Cinzel, Inter } from 'next/font/google';
import { themeInitScript } from '@/lib/site/theme-script';
import { introInitScript } from '@/lib/site/intro-script';
import { SITE_URL } from '@/lib/site/seo';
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

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'JIIT Toppers: attendance, timetable, mess menu and exams for JIIT Noida',
    template: '%s · JIIT Toppers',
  },
  description:
    'JIIT Toppers is a free student-built app for JIIT Noida (Sector 62 and 128): attendance, timetable, mess menu, exam dates, notes, free rooms, teachers and placements in one place, on the web and Android.',
  applicationName: 'JIIT Toppers',
  keywords: ['JIIT Toppers', 'JIIT', 'JIIT Noida', 'Jaypee Institute of Information Technology', 'JIIT attendance', 'JIIT timetable', 'JIIT mess menu', 'JIIT exams', 'JIIT notes', 'JIIT 62', 'JIIT 128', 'JIIT free rooms', 'JIIT placements'],
  authors: [{ name: 'Kaustubh Dua' }],
  creator: 'Kaustubh Dua',
  category: 'education',
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  appleWebApp: { capable: true, title: 'JIIT Toppers', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    siteName: 'JIIT Toppers',
    locale: 'en_IN',
    title: 'JIIT Toppers: your JIIT day in one place',
    description: 'Attendance, timetable, mess menu, exams, notes and free rooms for JIIT Noida students.',
    images: [{ url: '/pwa/icon-512', width: 512, height: 512, alt: 'JIIT Toppers' }],
  },
  twitter: { card: 'summary', title: 'JIIT Toppers', description: 'Attendance, timetable, mess menu, exams and notes for JIIT Noida students.', images: ['/pwa/icon-512'] },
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
