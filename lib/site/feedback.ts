import { OWNER } from './owner';

/**
 * A new GitHub issue, pre-filled with the page it came from. The student
 * reviews and posts it from their own GitHub account; nothing is sent until
 * they do. Only the page path is included, never personal data.
 */
export function feedbackUrl(path: string, kind: 'bug' | 'idea' = 'bug') {
  const title = kind === 'bug' ? 'Problem on ' + path : 'Idea: ';
  const body = kind === 'bug'
    ? `Page: ${path}\n\nWhat happened:\n\nWhat I expected:\n\nPhone or computer, and browser:\n`
    : `Page: ${path}\n\nWhat would help:\n`;
  const params = new URLSearchParams({ title, body, labels: kind === 'bug' ? 'bug' : 'enhancement' });
  return `${OWNER.repo}/issues/new?${params.toString()}`;
}
