'use client';

import { usePathname } from 'next/navigation';
import { feedbackUrl } from '@/lib/site/feedback';

/** Footer links that open a pre-filled email about the current page. */
export function FeedbackLinks() {
  const path = usePathname() || '/';
  return (
    <>
      <li><a href={feedbackUrl(path, 'bug')}>Report a problem</a></li>
      <li><a href={feedbackUrl(path, 'idea')}>Suggest an idea</a></li>
    </>
  );
}
