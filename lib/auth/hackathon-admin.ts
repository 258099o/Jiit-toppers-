import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { requireAppUser } from '@/lib/auth/current-user';
import {
  constantTimeEqual,
  verifySecretScrypt,
  verifyTotpCode,
} from '@/lib/auth/crypto-hardening.mjs';

export const ADMIN_SESSION_COOKIE = 'jt_hackathon_admin';
const SESSION_TTL_SECONDS = 60 * 60 * 6; // 6 hours

function getConfiguredAdminKey(): string | null {
  const key = process.env.HACKATHON_ADMIN_KEY?.trim();
  if (!key || key.length < 16) return null;
  return key;
}

function getConfiguredAdminKeyHash(): string | null {
  const hash = process.env.HACKATHON_ADMIN_KEY_HASH?.trim();
  if (!hash || !hash.startsWith('scrypt$')) return null;
  return hash;
}

function getSessionSigningSecret(): string | null {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET?.trim() ||
    getConfiguredAdminKey() ||
    getConfiguredAdminKeyHash() ||
    null
  );
}

function getConfiguredAdminTotpSecret(): string | null {
  const secret = process.env.ADMIN_TOTP_SECRET?.trim();
  if (!secret || secret.length < 16) return null;
  return secret;
}

function getConfiguredSyncSecret(): string | null {
  const secret = process.env.HACKATHON_SYNC_SECRET?.trim();
  if (!secret || secret.length < 16) return null;
  return secret;
}

function signTokenPayload(payloadB64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function isLocalAdminAuthConfigured(): boolean {
  return getConfiguredAdminKey() !== null || getConfiguredAdminKeyHash() !== null;
}

export function isAdminTotpRequired(): boolean {
  return getConfiguredAdminTotpSecret() !== null;
}

export function verifyAdminKey(candidate: string, totpCode?: string): boolean {
  if (typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const hash = getConfiguredAdminKeyHash();
  const plain = getConfiguredAdminKey();
  const keyValid = hash
    ? verifySecretScrypt(trimmed, hash)
    : plain
      ? constantTimeEqual(trimmed, plain)
      : false;
  if (!keyValid) return false;

  const totpSecret = getConfiguredAdminTotpSecret();
  if (totpSecret) {
    return verifyTotpCode(totpSecret, totpCode ?? '');
  }
  return true;
}

export function createAdminSessionToken(nowMs = Date.now()): string | null {
  const secret = getSessionSigningSecret();
  if (!secret) return null;
  const exp = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const payload = JSON.stringify({ role: 'ADMIN', exp, nonce: crypto.randomBytes(12).toString('hex') });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signTokenPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined, nowMs = Date.now()): boolean {
  const secret = getSessionSigningSecret();
  if (!secret || !token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = signTokenPayload(payloadB64, secret);
  if (!constantTimeEqual(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: unknown;
      exp?: unknown;
    };
    if (parsed.role !== 'ADMIN' || typeof parsed.exp !== 'number') return false;
    return parsed.exp > Math.floor(nowMs / 1000);
  } catch {
    return false;
  }
}

export function verifySystemSyncBearer(authHeader: string | null): boolean {
  const secret = getConfiguredSyncSecret();
  if (!secret || !authHeader) return false;
  if (!authHeader.startsWith('Bearer ')) return false;
  const candidate = authHeader.slice(7).trim();
  if (!candidate) return false;
  return constantTimeEqual(candidate, secret);
}

export type HackathonAdminResult =
  | { ok: true; admin: { id: string | null; email: string | null; method: 'USER_ROLE' | 'ADMIN_SESSION' } }
  | { ok: false; status: 401 | 403; code: 'ADMIN_AUTH_REQUIRED' | 'ADMIN_ONLY' };

export async function requireHackathonAdmin(): Promise<HackathonAdminResult> {
  // 1. Check the Neon Auth session + Prisma User.role === 'ADMIN'
  const appUser = await requireAppUser();
  if (appUser.ok) {
    if (appUser.user.role === 'ADMIN') {
      return {
        ok: true,
        admin: { id: appUser.user.id, email: appUser.user.email, method: 'USER_ROLE' },
      };
    }
    return { ok: false, status: 403, code: 'ADMIN_ONLY' };
  }

  // 2. Check HMAC-signed HttpOnly admin session cookie (only active when HACKATHON_ADMIN_KEY or HASH is configured)
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (verifyAdminSessionToken(sessionToken)) {
    return {
      ok: true,
      admin: { id: null, email: 'local-admin', method: 'ADMIN_SESSION' },
    };
  }

  return { ok: false, status: 401, code: 'ADMIN_AUTH_REQUIRED' };
}

export async function isCurrentRequestAdmin(): Promise<boolean> {
  const result = await requireHackathonAdmin();
  return result.ok;
}
