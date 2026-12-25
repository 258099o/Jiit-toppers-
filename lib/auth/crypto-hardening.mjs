import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

/** Constant-time string comparison. */
export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Memory-hard scrypt KDF hash (`scrypt$N$r$p$saltB64$hashB64`). */
export function hashSecretScrypt(secret) {
  if (typeof secret !== 'string' || !secret.length) {
    throw new Error('Secret must be a non-empty string');
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(secret, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

/** Verifies a candidate secret against a `scrypt$...` hash in constant time. */
export function verifySecretScrypt(candidate, storedHash) {
  if (typeof candidate !== 'string' || candidate.length > 4096 || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('
}

export function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function decodeBase32(input) {
  const clean = String(input).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid base32 character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Generates a 160-bit Base32 TOTP secret (compatible with Google Authenticator / Authy). */
export function generateTotpSecret() {
  return encodeBase32(crypto.randomBytes(20));
}

export function buildTotpUri({ secret, account, issuer = 'JIIT Toppers' }) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/** RFC 6238 / 4226 6-digit TOTP code generator. */
export function generateTotpCode(secret, nowMs = Date.now(), stepSeconds = 30) {
  const key = decodeBase32(secret);
  const counter = BigInt(Math.floor(nowMs / 1000 / stepSeconds));
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(counter, 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, '0');
}

/** Verifies a 6-digit TOTP code within `window` 30s steps in constant time. */
export function verifyTotpCode(secret, candidateCode, options = {}) {
  const cleanCode = typeof candidateCode === 'string' ? candidateCode.trim() : '';
  if (!/^\d{6}$/.test(cleanCode) || typeof secret !== 'string' || !secret.trim()) return false;
  const window = options.window ?? 1;
  const stepSeconds = options.stepSeconds ?? 30;
  const nowMs = options.nowMs ?? Date.now();
  // Keep verification work bounded even if callers accidentally pass
  // untrusted configuration values.
  if (!Number.isInteger(window) || window < 0 || window > 2) return false;
  if (!Number.isInteger(stepSeconds) || stepSeconds < 1 || stepSeconds > 300) return false;
  if (!Number.isFinite(nowMs) || nowMs < 0) return false;

  let matched = false;
  try {
    for (let offset = -window; offset <= window; offset += 1) {
      const expected = generateTotpCode(secret, nowMs + offset * stepSeconds * 1000, stepSeconds);
      if (constantTimeEqual(cleanCode, expected)) matched = true;
    }
  } catch {
    return false;
  }
  return matched;
}
);
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);

  // Only accept parameters emitted by this implementation. Hash strings may
  // come from persistent storage; never let their contents choose an
  // attacker-controlled CPU/memory cost for scryptSync.
  if (N !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) return false;
  if (!/^[A-Za-z0-9_-]{22}$/.test(parts[4]) || !/^[A-Za-z0-9_-]{86}$/.test(parts[5])) return false;

  try {
    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    if (salt.length !== 16 || expected.length !== SCRYPT_KEYLEN) return false;
    const actual = crypto.scryptSync(candidate, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
    });
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function decodeBase32(input) {
  const clean = String(input).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid base32 character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Generates a 160-bit Base32 TOTP secret (compatible with Google Authenticator / Authy). */
export function generateTotpSecret() {
  return encodeBase32(crypto.randomBytes(20));
}

export function buildTotpUri({ secret, account, issuer = 'JIIT Toppers' }) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/** RFC 6238 / 4226 6-digit TOTP code generator. */
export function generateTotpCode(secret, nowMs = Date.now(), stepSeconds = 30) {
  const key = decodeBase32(secret);
  const counter = BigInt(Math.floor(nowMs / 1000 / stepSeconds));
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(counter, 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, '0');
}

/** Verifies a 6-digit TOTP code within `window` 30s steps in constant time. */
export function verifyTotpCode(secret, candidateCode, options = {}) {
  const cleanCode = typeof candidateCode === 'string' ? candidateCode.trim() : '';
  if (!/^\d{6}$/.test(cleanCode) || typeof secret !== 'string' || !secret.trim()) return false;
  const window = options.window ?? 1;
  const stepSeconds = options.stepSeconds ?? 30;
  const nowMs = options.nowMs ?? Date.now();

  let matched = false;
  try {
    for (let offset = -window; offset <= window; offset += 1) {
      const expected = generateTotpCode(secret, nowMs + offset * stepSeconds * 1000, stepSeconds);
      if (constantTimeEqual(cleanCode, expected)) matched = true;
    }
  } catch {
    return false;
  }
  return matched;
}
