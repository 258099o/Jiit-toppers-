import crypto from 'node:crypto';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import { verifySecretArgon2id, verifyTotpCode } from '@/lib/auth/crypto-hardening.mjs';
import { databaseUnavailable, guard, jsonNoStore, parseBody, trackApiTiming, withTimeout } from '@/lib/http/api';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ACTIVE_KEY = 'security:2fa';
const TWO_FACTOR_COOKIE = 'jt_2fa_ok';

const ChallengeSchema = z.object({
  code: z.string().trim().min(6).max(32),
});

type StoredTwoFactor = {
  enabled: boolean;
  secret: string;
  recoveryHash: string;
  enrolledAt: string;
};

function signChallengeCookie(userId: string, issuedAtSec: number): string {
  const secret = process.env.CRON_SECRET || process.env.WEBHOOK_SIGNING_SECRET || process.env.DATABASE_URL || 'jiit-toppers-2fa';
  const payload = `${userId}.${issuedAtSec}`;
  const mac = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${mac}`;
}

export async function POST(request: NextRequest) {
  return trackApiTiming('/api/auth/2fa/challenge', request, async () => {
    const checked = await guard(request, { mutate: true, rateLimit: { max: 15, windowMs: 60_000 } });
    if (!checked.ok) return checked.response;
    if (!isDatabaseConfigured()) return databaseUnavailable();

    const body = await parseBody(request, ChallengeSchema, 2048, 'INVALID_2FA_CHALLENGE');
    if (!body.ok) return body.response;

    const item = await withTimeout(
      prisma.userSyncItem.findUnique({
        where: { userId_key: { userId: checked.user.id, key: ACTIVE_KEY } },
        select: { value: true },
      }),
      4000,
      '2fa.challenge.lookup',
    );
    if (!item) return jsonNoStore({ error: 'TWO_FACTOR_NOT_ENABLED' }, 400);

    let stored: Partial<StoredTwoFactor>;
    try {
      stored = JSON.parse(item.value) as Partial<StoredTwoFactor>;
    } catch {
      return jsonNoStore({ error: 'INVALID_2FA_STATE' }, 400);
    }

    if (!stored.enabled || !stored.secret) {
      return jsonNoStore({ error: 'TWO_FACTOR_NOT_ENABLED' }, 400);
    }

    const candidate = body.data.code.trim();
    const isTotp = /^\d{6}$/.test(candidate) && verifyTotpCode(stored.secret, candidate);
    const isRecovery = Boolean(stored.recoveryHash && verifySecretArgon2id(candidate.toUpperCase(), stored.recoveryHash));

    if (!isTotp && !isRecovery) {
      return jsonNoStore({ error: 'INVALID_2FA_CODE' }, 401);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const res = jsonNoStore({ ok: true, method: isTotp ? 'totp' : 'recovery' }, 200);
    res.cookies.set(
      TWO_FACTOR_COOKIE,
      signChallengeCookie(checked.user.id, nowSec),
      secureCookieOptions(request, { maxAge: 12 * 60 * 60, sameSite: 'lax' }),
    );
    return res;
  });
}
