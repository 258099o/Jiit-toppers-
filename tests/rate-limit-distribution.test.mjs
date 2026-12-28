import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function routeFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return routeFiles(path);
    return entry.isFile() && entry.name === 'route.ts' ? [path] : [];
  });
}

test('API routes do not keep their own counters', () => {
  const routes = routeFiles(join(process.cwd(), 'app', 'api'));
  const offenders = routes.filter(path => {
    const source = readFileSync(path, 'utf8');
    return /\bhitWindow\b/.test(source);
  });
  assert.deepEqual(offenders, [], 'API routes must use guard or the limit helpers, which fail closed and answer with Retry-After');
});

test('API mutation routes must authenticate/rate-limit through the shared guard or limiter', () => {
  const routes = routeFiles(join(process.cwd(), 'app', 'api'));
  const offenders = routes.filter(path => {
    const source = readFileSync(path, 'utf8');
    const hasMutation = /export\s+async\s+function\s+(POST|PUT|PATCH|DELETE)\b/.test(source);
    const hasSharedProtection = /\bguard\s*\(|\blimit(Address|PageVisit)\s*\(/.test(source);
    return hasMutation && !hasSharedProtection;
  });
  assert.deepEqual(offenders, [], 'Every API mutation route must use the shared auth guard or distributed limiter');
});
test('authenticated API read routes use the shared guard or distributed limiter', () => {
  const routes = routeFiles(join(process.cwd(), 'app', 'api'));
  const offenders = routes.filter(path => {
    const source = readFileSync(path, 'utf8');
    const hasAuthenticatedGet = /export\s+async\s+function\s+GET\b/.test(source) && /requireAppUser\s*\(/.test(source);
    const hasSharedProtection = /\bguard\s*\(|\blimit(Address|PageVisit)\s*\(/.test(source);
    return hasAuthenticatedGet && !hasSharedProtection;
  });
  assert.deepEqual(offenders, [], 'Authenticated API reads must use the shared auth guard or distributed limiter');
});

test('a signed-in route is not limited by address alone', () => {
  // Admin tools and secret-checked feeds stay strict per address on purpose.
  const strict = /hackathons[\\/](sync|system-request|\[id\])/;
  const offenders = routeFiles(join(process.cwd(), 'app', 'api')).filter(path => {
    const source = readFileSync(path, 'utf8');
    return /requireAppUser\s*\(/.test(source) && !strict.test(path) && !/\blimit(Account|Caller)\s*\(|\bguard\s*\(/.test(source);
  });
  assert.deepEqual(offenders, [], 'One student must not use up the limit of everyone on the same Wi-Fi');
});
test('routes that check a second code stay strict per address and per account', () => {
  for (const route of ['2fa', join('2fa', 'challenge')]) {
    const source = readFileSync(join(process.cwd(), 'app', 'api', 'auth', route, 'route.ts'), 'utf8');
    assert.match(source, /strictAddress: true/);
    assert.match(source, /limitCodeGuesses\(/);
  }
});
