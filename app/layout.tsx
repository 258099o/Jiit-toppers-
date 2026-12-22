import type { Metadata, Viewport } from 'next';
import { Cinzel, Inter } from 'next/font/google';
import { themeInitScript } from '@/lib/site/theme-script';
import { introInitScript } from '@/lib/site/intro-script';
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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'JIIT Toppers — the student workspace for JIIT',
    template: '%s · JIIT Toppers',
  },
  description:
    'Track grades and attendance, plan exams, share verified study resources and prepare for placements — a student-first workspace for JIIT Noida.',
  applicationName: 'JIIT Toppers',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'JIIT Toppers', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    siteName: 'JIIT Toppers',
    title: 'JIIT Toppers',
    description: 'A student-first academic workspace for JIIT Noida.',
  },
  robots: { index: true, follow: true },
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
