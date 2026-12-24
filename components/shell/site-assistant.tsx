'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

// Topper only runs in the browser and is not needed for the first paint.
const TopperPet = dynamic(() => import('@/components/assistant/topper-pet').then(mod => mod.TopperPet), { ssr: false });

const sectionByPrefix: [string, string][] = [
  ['/portal', 'portal'],
  ['/timetable', 'timetable'],
  ['/mess', 'mess'],
  ['/academics', 'academics'],
  ['/vault', 'resources'],
  ['/exams', 'exams'],
  ['/placements', 'placements'],
  ['/careers', 'placements'],
  ['/campus', 'campus'],
  ['/community', 'community'],
  ['/hackathons', 'hackathons'],
  ['/dashboard', 'dashboard'],
];

/** Floating assistant: hosted AI when configured, else free on-device AI and live JIIT facts. */
export function SiteAssistant({ firstName = null }: { firstName?: string | null }) {
  const pathname = usePathname() ?? '/';
  const section = sectionByPrefix.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? (pathname === '/' ? 'home' : 'default');
  return <TopperPet currentSection={section} firstName={firstName} endpoint={process.env.NEXT_PUBLIC_AI_CHAT_ENDPOINT || undefined} />;
}
