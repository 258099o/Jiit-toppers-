import { createHash } from 'node:crypto';

/**
 * The Content-Security-Policy, in one place. `proxy.ts` sends it with a nonce for pages rendered on
 * each request; `next.config.ts` sends it with 'unsafe-inline' for everything else, because pages
 * built once cannot carry a new nonce per visit.
 *
 * Each address outside this site is here for one feature:
 * - accounts.google.com/gsi: Google's sign-in button;
 * - *.neon.tech: the check that the sign-in service answers before leaving for it;
 * - www.googleapis.com: Google Drive;
 * - huggingface.co, *.hf.co, raw.githubusercontent.com: the on-device AI model and its runtime;
 * - drive.google.com, docs.google.com: file previews;
 * - images from any https address: event posters and profile photos.
 */
const DIRECTIVES = {
  'default-src': "'self'",
  // React writes style attributes, which a nonce cannot cover.
  'style-src': "'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  'img-src': "'self' data: blob: https:",
  'font-src': "'self' data:",
  'connect-src': "'self' https://www.googleapis.com https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com https://accounts.google.com/gsi/ https://*.neon.tech",
  // Chrome shows that PDF in a frame of its own, so the same blob: is needed here.
  'frame-src': "'self' blob: https://accounts.google.com/gsi/ https://drive.google.com https://docs.google.com",
  'worker-src': "'self' blob:",
  'frame-ancestors': "'none'",
  // The marks report from the JIIT portal is a PDF made in the page and shown in an <object>.
  'object-src': 'blob:',
  'base-uri': "'self'",
  'form-action': "'self' https://accounts.google.com",
  'report-uri': '/api/telemetry/csp',
};

/** The CSP source that allows exactly this inline script. */
export const scriptHash = source => `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`;

/** @param {{ nonce?: string, hashes?: string[], dev?: boolean }} [options] */
export function contentSecurityPolicy({ nonce, hashes = [], dev = false } = {}) {
  const inline = nonce ? [`'nonce-${nonce}'`, ...hashes] : ["'unsafe-inline'"];
  // 'wasm-unsafe-eval' lets the on-device AI compile WebAssembly; it does not allow eval() of text.
  const scripts = ["'self'", ...inline, "'wasm-unsafe-eval'", ...(dev ? ["'unsafe-eval'"] : []), 'https://accounts.google.com/gsi/client'];
  return Object.entries({ 'script-src': scripts.join(' '), ...DIRECTIVES }).map(([name, value]) => `${name} ${value}`).join('; ');
}

/** For a Study Vault file shown in a frame: it may display itself and nothing else. */
export const FILE_POLICY = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'";

/**
 * Pages rendered on every request, so their scripts can carry a nonce. A page missing here still
 * works, with 'unsafe-inline'. A page here that Next builds ahead of time would lose its scripts;
 * `e2e/csp.spec.mjs` fails if that happens.
 */
const PER_REQUEST = [
  /^\/$/,
  /^\/(academics|account|admin|admin\/drive|calendar|campus|careers|classroom|community|dashboard|events|exams|hackathons|mess|notifications|papers|placements|portal|rooms|settings|sign-in|status|timetable|vault)$/,
  /^\/community\/(u\/)?[^/]+$/,
  /^\/events\/[^/]+$/,
  /^\/vault\/subject\/[^/]+$/,
];

export function rendersPerRequest(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  return PER_REQUEST.some(pattern => pattern.test(path));
}

const trimmed = value => (typeof value === 'string' ? value.slice(0, 200) : undefined);

/** An address without its path or query, which can hold private details. Words such as "inline" stay. */
function originOnly(value) {
  if (typeof value !== 'string' || !value) return undefined;
  if (!value.includes(':')) return value.slice(0, 40);
  try {
    const url = new URL(value);
    return url.origin === 'null' ? url.protocol : url.origin;
  } catch {
    return undefined;
  }
}

function pathOnly(value) {
  try { return new URL(value).pathname.slice(0, 200); } catch { return undefined; }
}

/** What is worth logging from a browser's report, or null when it is not about this site's own code. */
export function summariseReport(body) {
  const report = body?.['csp-report'];
  if (!report || typeof report !== 'object') return null;
  const directive = trimmed(report['effective-directive'] ?? report['violated-directive']);
  if (!directive) return null;
  const blocked = originOnly(report['blocked-uri']);
  const source = originOnly(report['source-file']);
  // Browser extensions add scripts of their own to every page.
  if ([blocked, source].some(value => /^(chrome|moz|safari-web|ms-browser)-extension(:|$)/.test(value ?? ''))) return null;
  return { directive, blocked, source, page: pathOnly(report['document-uri']), line: Number.isInteger(report['line-number']) ? report['line-number'] : undefined };
}
