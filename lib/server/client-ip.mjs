/** Resolve the client address using proxy-provided headers in a safe precedence order. */
export function clientIpFromHeaders(headers) {
  const realIp = headers?.get?.('x-real-ip')?.trim();
  if (realIp) return realIp;

  // Trusted reverse proxies append the address they observed. The left-most
  // X-Forwarded-For value is client-controlled and must not be preferred.
  const forwarded = headers?.get?.('x-forwarded-for');
  const chain = forwarded?.split(',').map(value => value.trim()).filter(Boolean) ?? [];
  return chain.at(-1) ?? 'unknown';
}
