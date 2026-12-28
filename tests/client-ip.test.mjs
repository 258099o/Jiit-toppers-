import test from 'node:test';
import assert from 'node:assert/strict';
import { clientIpFromHeaders } from '../lib/server/client-ip.mjs';

function headers(values = {}) {
  return new Headers(values);
}

test('prefers a valid reverse-proxy real IP header', () => {
  assert.equal(clientIpFromHeaders(headers({
    'x-real-ip': '203.0.113.10',
    'x-forwarded-for': '198.51.100.99, 203.0.113.10',
  })), '203.0.113.10');
});

test('uses the right-most valid forwarded address instead of a spoofable prefix', () => {
  assert.equal(clientIpFromHeaders(headers({
    'x-forwarded-for': '198.51.100.99, 192.0.2.45',
  })), '192.0.2.45');
});

test('ignores malformed real-IP values and falls back to a valid forwarded address', () => {
  assert.equal(clientIpFromHeaders(headers({
    'x-real-ip': 'not-an-ip',
    'x-forwarded-for': '198.51.100.99, 192.0.2.45',
  })), '192.0.2.45');
});

test('ignores malformed and empty forwarded entries', () => {
  assert.equal(clientIpFromHeaders(headers({
    'x-forwarded-for': ' , not-an-ip, 192.0.2.7, ',
  })), '192.0.2.7');
  assert.equal(clientIpFromHeaders(headers({ 'x-forwarded-for': 'not-an-ip' })), 'unknown');
  assert.equal(clientIpFromHeaders(headers()), 'unknown');
});
