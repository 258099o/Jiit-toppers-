'use client';

import { usePathname } from 'next/navigation';
import { feedbackUrl } from '@/lib/site/feedback';

/** Footer links that open a pre-filled GitHub issue for the current page. */
export function FeedbackLinks() {
  const path = usePathname() || '/';
  return (
    <>
      <li><a href={feedbackUrl(path, 'bug')} target="_blank" rel="noopener noreferrer">Report a problem ↗</a></li>
      <li><a href={feedbackUrl(path, 'idea')} target="_blank" rel="noopener noreferrer">Suggest an idea ↗</a></li>
    </>
  );
}
