import dns from 'node:dns/promises';
import { isPrivateOrReservedIp } from './network/ip-address.mjs';
import { validateOfficialHackathonUrl } from './hackathon-validation';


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
