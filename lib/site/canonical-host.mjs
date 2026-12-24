/**
 * Every Vercel deploy also answers on its own one-off address
 * (jiit-toppers-<id>-<team>.vercel.app). Sign-in only trusts the main
 * address, so a visitor who opens a one-off address could not sign in.
 * In production those visitors are sent to the main address instead.
 *
 * Returns the URL to redirect to, or null to serve the request as is.
 */
export function canonicalRedirect({ host, env, siteUrl, path, search }) {
  if (env !== 'production' || !host || !siteUrl) return null;
  let canonical;
  try { canonical = new URL(siteUrl); } catch { return null; }
  const current = String(host).toLowerCase().split(':')[0];
  if (current === canonical.hostname || !current.endsWith('.vercel.app')) return null;
  return `${canonical.origin}${path || '/'}${search || ''}`;
}
