import assert from 'node:assert/strict';
import test from 'node:test';
import { isPrivateOrReservedIp } from '../lib/network/ip-address.mjs';

test('blocks private, loopback, link-local, shared, documentation and reserved IPv4', () => {
  for (const ip of [
    '0.1.2.3', '10.1.2.3', '100.64.0.1', '127.0.0.1',
    '169.254.169.254', '172.16.0.1', '172.31.255.254',
    '192.0.0.8', '192.0.2.10', '192.31.196.1', '192.52.193.1',
    '192.88.99.1', '192.168.1.1', '192.175.48.1',
    '198.18.0.1', '198.51.100.2', '203.0.113.8',
    '224.0.0.1', '240.0.0.1',
  ]) assert.equal(isPrivateOrReservedIp(ip), true, ip);
});

test('allows globally routable IPv4 addresses', () => {
  for (const ip of ['1.1.1.1', '8.8.8.8', '93.184.216.34', '203.1.2.3']) {
    assert.equal(isPrivateOrReservedIp(ip), false, ip);
  }
});

test('blocks non-global, special-purpose and transition IPv6 addresses', () => {
  for (const ip of [
    '::', '::1', '::ffff:127.0.0.1', '64:ff9b::808:808',
    'fc00::1', 'fd12:3456::1', 'fe80::1', 'ff02::1',
    '2001:db8::1', '2001:0:1::1', '2002:0808:0808::1',
    '3fff::1', '3fff:0:ffff::1',
  ]) assert.equal(isPrivateOrReservedIp(ip), true, ip);
});

test('allows globally routable IPv6 unicast addresses', () => {
  for (const ip of ['2001:4860:4860::8888', '2606:4700:4700::1111']) {
    assert.equal(isPrivateOrReservedIp(ip), false, ip);
  }
});

test('fails closed for malformed address input', () => {
  for (const ip of ['', 'not-an-ip', 'localhost', '999.1.1.1']) {
    assert.equal(isPrivateOrReservedIp(ip), true, ip);
  }
});
