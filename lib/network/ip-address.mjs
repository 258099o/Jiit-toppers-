import net from 'node:net';

function ipv4Number(address) {
  if (!net.isIPv4(address)) return null;
  return address.split('.').reduce((value, octet) => (value * 256) + Number(octet), 0);
}

function inV4Range(value, network, prefix) {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (value & mask) === (network & mask);
}

function parseIpv6(address) {
  let input = address.toLowerCase().split('%')[0];
  if (input.includes('.')) {
    const lastColon = input.lastIndexOf(':');
    const ipv4 = ipv4Number(input.slice(lastColon + 1));
    if (ipv4 === null) return null;
    input = input.slice(0, lastColon + 1) +
      ((ipv4 >>> 16) & 0xffff).toString(16) + ':' + (ipv4 & 0xffff).toString(16);
  }

  const halves = input.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8 || groups.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  return groups.map((part) => Number.parseInt(part, 16));
}

/** True unless the address belongs to globally routable unicast space. */
export function isPrivateOrReservedIp(ip) {
  if (typeof ip !== 'string') return true;
  const normalized = ip.trim().toLowerCase();
  if (net.isIPv4(normalized)) {
    const value = ipv4Number(normalized);
    const ranges = [
      ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10],
      ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
      ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.31.196.0', 24],
      ['192.52.193.0', 24], ['192.88.99.0', 24],
      ['192.168.0.0', 16], ['192.175.48.0', 24], ['198.18.0.0', 15], ['198.51.100.0', 24],
      ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
    ];
    return ranges.some(([network, prefix]) => inV4Range(value, ipv4Number(network), prefix));
  }

  if (!net.isIPv6(normalized)) return true;
  const groups = parseIpv6(normalized);
  if (!groups) return true;

  // Only global-unicast 2000::/3 is potentially public. This excludes
  // unspecified, loopback, link-local, ULA, multicast, mapped and NAT64 space.
  if ((groups[0] & 0xe000) !== 0x2000) return true;

  // Exclude IETF special-purpose allocations, documentation and transition ranges.
  if (groups[0] === 0x2001 && (groups[1] & 0xfe00) === 0) return true;
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;
  if (groups[0] === 0x2002) return true; // 6to4 embeds arbitrary IPv4 destinations.
  if (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0) return true; // RFC 9637 documentation prefix.
  return false;
}
