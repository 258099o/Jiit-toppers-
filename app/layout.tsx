import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Plus_Jakarta_Sans } from 'next/font/google';
import { themeInitScript } from '@/lib/site/theme-script';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans-loaded',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif-loaded',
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
    { media: '(prefers-color-scheme: light)', color: '#f6f7fb' },
    { media: '(prefers-color-scheme: dark)', color: '#090e1d' },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${plusJakarta.variable} ${instrumentSerif.variable}`} data-theme="light" suppressHydrationWarning>
      <head>
        {/* Static, first-party constant (no user input): applies the saved theme before paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
