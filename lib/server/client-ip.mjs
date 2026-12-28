import { isIP } from 'node:net';

/** Resolve a client address from headers populated by the trusted hosting proxy. */
export function clientIpFromHeaders(headers) {
  const realIp = headers?.get?.('x-real-ip')?.trim();
  if (realIp && isIP(realIp)) return realIp;

  // The left-most X-Forwarded-For value is client-controlled. Walk from the
  // proxy-appended end and ignore malformed entries instead of using them as
  // rate-limit keys.
  const forwarded = headers?.get?.('x-forwarded-for');
  const chain = forwarded?.split(',').map(value => value.trim()).filter(Boolean) ?? [];
  for (let index = chain.length - 1; index >= 0; index -= 1) {
    if (isIP(chain[index])) return chain[index];
  }
  return 'unknown';
}
