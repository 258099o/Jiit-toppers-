'use client';

import { usePathname } from 'next/navigation';
import { AskAiPet } from '@/components/ask-ai-pet';

const sectionByPrefix: [string, string][] = [
  ['/academics', 'academics'],
  ['/vault', 'resources'],
  ['/exams', 'exams'],
  ['/careers', 'placements'],
  ['/campus', 'campus'],
  ['/community', 'community'],
  ['/hackathons', 'hackathons'],
  ['/dashboard', 'dashboard'],
];

/** Floating assistant. Replies are local and rule-based unless an AI endpoint is configured. */
export function SiteAssistant() {
  const pathname = usePathname() ?? '/';
  const section = sectionByPrefix.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 'home';
  return <AskAiPet currentSection={section} endpoint={process.env.NEXT_PUBLIC_AI_CHAT_ENDPOINT || undefined} />;
}
