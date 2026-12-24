import { OWNER } from './owner';

/**
 * An email to the builder, pre-filled with the page it came from. The student
 * reviews and sends it from their own mail app; nothing is sent until they do.
 * Only the page path is included, never personal data.
 */
export function feedbackUrl(path: string, kind: 'bug' | 'idea' = 'bug') {
  const subject = kind === 'bug' ? 'JIIT Toppers: problem on ' + path : 'JIIT Toppers: idea';
  const body = kind === 'bug'
    ? `Page: ${path}\n\nWhat happened:\n\nWhat I expected:\n\nPhone or computer, and browser:\n`
    : `Page: ${path}\n\nWhat would help:\n`;
  return `mailto:${OWNER.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
