/**
 * College email recognition. JIIT addresses end in `jiit.ac.in` (students and
 * staff use `mail.jiit.ac.in`). Ownership is proven by the sign-in itself:
 * Neon Auth only issues a session after the email link/code or Google confirms
 * the address, so a verified address in these domains means a JIIT mailbox.
 */
export const DEFAULT_COLLEGE_DOMAINS = ['jiit.ac.in'];

/** Parses a comma-separated domain list such as "jiit.ac.in, jiet.ac.in". */
export function parseDomains(value) {
  const domains = String(value ?? '')
    .split(',')
    .map(d => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(d => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d));
  return domains.length ? [...new Set(domains)] : DEFAULT_COLLEGE_DOMAINS;
}

/** The domain after the last "@", lower-cased, or null when the address is malformed. */
export function emailDomain(email) {
  const text = String(email ?? '').trim().toLowerCase();
  const at = text.lastIndexOf('@');
  if (at < 1 || at === text.length - 1) return null;
  const domain = text.slice(at + 1);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? domain : null;
}

/** True for an address at one of the domains or any of their subdomains (mail.jiit.ac.in). */
export function isCollegeEmail(email, domains = DEFAULT_COLLEGE_DOMAINS) {
  const domain = emailDomain(email);
  if (!domain) return false;
  return domains.some(allowed => domain === allowed || domain.endsWith(`.${allowed}`));
}
