import dns from 'node:dns/promises';
import net from 'node:net';
import { validateOfficialHackathonUrl } from './hackathon-validation';

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const v4Mapped = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;

  if (net.isIPv4(v4Mapped)) {
    const parts = v4Mapped.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export type ServerUrlCheckResult =
  | { ok: true; url: string; checkStatus: string }
  | { ok: false; code: string; error: string };

interface UrlCheckDeps {
  lookup?: (hostname: string) => Promise<{ address: string }[]>;
  fetchFn?: typeof fetch;
}

export async function verifyHackathonUrlServer(
  rawUrl: string,
  deps: UrlCheckDeps = {},
): Promise<ServerUrlCheckResult> {
  const staticCheck = validateOfficialHackathonUrl(rawUrl);
  if (!staticCheck.ok) return staticCheck;

  const lookupFn =
    deps.lookup ?? ((hostname: string) => dns.lookup(hostname, { all: true }));
  const fetchFn = deps.fetchFn ?? fetch;

  let addresses: { address: string }[];
  try {
    addresses = await lookupFn(staticCheck.hostname);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOTFOUND' || code === 'EAI_NONAME') {
      // Distinguish genuine NXDOMAIN (online DNS works) from an offline/sandboxed host
      let dnsOnline = false;
      try {
        const probe = await lookupFn('github.com');
        dnsOnline = probe.length > 0;
      } catch {
        dnsOnline = false;
      }

      if (dnsOnline) {
        return {
          ok: false,
          code: 'URL_DOMAIN_NOT_FOUND',
          error: 'Official URL domain does not exist. Check the website address and try again.',
        };
      }
      return { ok: true, url: staticCheck.url, checkStatus: 'UNVERIFIED_OFFLINE' };
    }
    return { ok: true, url: staticCheck.url, checkStatus: 'UNVERIFIED_OFFLINE' };
  }

  if (!addresses.length || addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
    return {
      ok: false,
      code: 'URL_PRIVATE_HOST_BLOCKED',
      error: 'Official URL resolves to a private or non-public network address.',
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetchFn(staticCheck.url, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get('location');
        if (loc) {
          const resolvedLoc = new URL(loc, staticCheck.url).toString();
          const locCheck = validateOfficialHackathonUrl(resolvedLoc);
          if (!locCheck.ok) {
            return {
              ok: false,
              code: 'UNSAFE_REDIRECT',
              error: 'Official URL redirects to an unsafe or invalid destination.',
            };
          }
        }
        return { ok: true, url: staticCheck.url, checkStatus: 'VERIFIED_REACHABLE' };
      }

      if (
        (response.status >= 200 && response.status < 300) ||
        response.status === 403 ||
        response.status === 405
      ) {
        return { ok: true, url: staticCheck.url, checkStatus: 'VERIFIED_REACHABLE' };
      }

      if (response.status === 404 || response.status === 410) {
        return {
          ok: false,
          code: 'URL_NOT_FOUND',
          error: `Official URL returned HTTP ${response.status} (page not found).`,
        };
      }

      return { ok: true, url: staticCheck.url, checkStatus: `HTTP_${response.status}` };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return { ok: true, url: staticCheck.url, checkStatus: 'UNVERIFIED_OFFLINE' };
  }
}
