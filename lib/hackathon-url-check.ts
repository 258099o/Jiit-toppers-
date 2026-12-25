import dns from 'node:dns/promises';
import https from 'node:https';
import net from 'node:net';
import { isPrivateOrReservedIp } from './network/ip-address.mjs';
import { validateOfficialHackathonUrl } from './hackathon-validation';

export type ServerUrlCheckResult =
  | { ok: true; url: string; checkStatus: string }
  | { ok: false; code: string; error: string };

interface PinnedHeadResponse {
  status: number;
  location: string | null;
}

interface UrlCheckDeps {
  lookup?: (hostname: string) => Promise<{ address: string }[]>;
  requestFn?: (url: string, address: string, timeoutMs: number) => Promise<PinnedHeadResponse>;
}

function requestPinnedHead(url: string, address: string, timeoutMs: number): Promise<PinnedHeadResponse> {
  return new Promise((resolve, reject) => {
    const family = net.isIP(address);
    if (!family) {
      reject(new Error('DNS returned an invalid IP address'));
      return;
    }

    // Pin the TCP connection to the exact address checked above. TLS still
    // validates the original hostname and uses it for SNI/certificate checks.
    const pinnedLookup = ((
      _hostname: string,
      options: unknown,
      callback: (...args: unknown[]) => void,
    ) => {
      if (options && typeof options === 'object' && 'all' in options && options.all) {
        callback(null, [{ address, family }]);
      } else {
        callback(null, address, family);
      }
    }) as unknown as NonNullable<https.RequestOptions['lookup']>;

    const request = https.request(url, {
      method: 'HEAD',
      lookup: pinnedLookup,
      servername: new URL(url).hostname,
    }, (response) => {
      const result = {
        status: response.statusCode ?? 0,
        location: response.headers.location ?? null,
      };
      response.resume();
      response.once('end', () => resolve(result));
      response.once('error', reject);
    });

    request.setTimeout(timeoutMs, () => request.destroy(new Error('URL check timed out')));
    request.once('error', reject);
    request.end();
  });
}

export async function verifyHackathonUrlServer(
  rawUrl: string,
  deps: UrlCheckDeps = {},
): Promise<ServerUrlCheckResult> {
  const staticCheck = validateOfficialHackathonUrl(rawUrl);
  if (!staticCheck.ok) return staticCheck;

  const lookupFn =
    deps.lookup ?? ((hostname: string) => dns.lookup(hostname, { all: true }));
  const requestFn = deps.requestFn ?? requestPinnedHead;

  let addresses: { address: string }[];
  try {
    addresses = await lookupFn(staticCheck.hostname);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOTFOUND' || code === 'EAI_NONAME') {
      // Distinguish a real NXDOMAIN from an offline/sandboxed resolver.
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
    // Do not re-resolve the hostname when connecting: that would permit DNS
    // rebinding between the safety check and the outbound request.
    const response = await requestFn(staticCheck.url, addresses[0].address, 3500);

    if (response.status >= 300 && response.status < 400) {
      // Redirects are never followed. Validate the advertised destination
      // syntactically so an unsafe redirect is reported to the submitter.
      if (response.location) {
        const resolvedLoc = new URL(response.location, staticCheck.url).toString();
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
  } catch {
    return { ok: true, url: staticCheck.url, checkStatus: 'UNVERIFIED_OFFLINE' };
  }
}
