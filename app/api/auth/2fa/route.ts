import crypto from 'node:crypto';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  buildTotpUri,
  generateTotpSecret,
  hashSecretArgon2id,
  verifyTotpCode,
} from '@/lib/auth/crypto-hardening.mjs';
import { checkSecondCode, givePass, limitCodeGuesses } from '@/lib/auth/two-factor';
import { readSetup, TWO_FACTOR_COOKIE, TWO_FACTOR_KEY as ACTIVE_KEY, TWO_FACTOR_PENDING_KEY as PENDING_KEY } from '@/lib/auth/two-factor-pass.mjs';
import { databaseUnavailable, guard, jsonNoStore, parseBody, trackApiTiming, withTimeout } from '@/lib/http/api';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { isDatabaseConfigured } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TwoFactorActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('enroll') }),
  z.object({ action: z.literal('verify'), code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit authenticator code') }),
  z.object({ action: z.literal('disable'), code: z.string().trim().min(6).max(32) }),
]);

type StoredTwoFactor = {
  enabled: boolean;
  secret: string;
  recoveryHash: string;
  enrolledAt: string;
};

export async function GET(request: NextRequest) {
  return trackApiTiming('/api/auth/2fa', request, async () => {
    const checked = await guard(request);
    if (!checked.ok) return checked.response;
    if (!isDatabaseConfigured()) return databaseUnavailable();

    const item = await withTimeout(
      studentDb(checked.user.id).userSyncItem.findUnique({
        where: { userId_key: { userId: checked.user.id, key: ACTIVE_KEY } },
        select: { value: true },
      }),
      4000,
      '2fa.status',
    );
    if (!item) return jsonNoStore({ enabled: false, enrolledAt: null });

    try {
      const parsed = JSON.parse(item.value) as Partial<StoredTwoFactor>;
      return jsonNoStore({ enabled: Boolean(parsed.enabled), enrolledAt: parsed.enrolledAt ?? null });
    } catch {
      return jsonNoStore({ enabled: false, enrolledAt: null });
    }
  });
}

export async function POST(request: NextRequest) {
  return trackApiTiming('/api/auth/2fa', request, async () => {
    const checked = await guard(request, { mutate: true, rateLimit: { max: 20, windowMs: 60_000, strictAddress: true } });
    if (!checked.ok) return checked.response;
    if (!isDatabaseConfigured()) return databaseUnavailable();

    const body = await parseBody(request, TwoFactorActionSchema, 4096, 'INVALID_2FA_REQUEST');
    if (!body.ok) return body.response;

    const userId = checked.user.id;
    const now = new Date();
    const over = body.data.action === 'enroll' ? null : await limitCodeGuesses(userId);
    if (over) return over;

    if (body.data.action === 'enroll') {
      const secret = generateTotpSecret();
      const uri = buildTotpUri({ secret, account: checked.user.email });
      await withTimeout(
        studentDb(userId).userSyncItem.upsert({
          where: { userId_key: { userId, key: PENDING_KEY } },
          create: { userId, key: PENDING_KEY, value: JSON.stringify({ secret }), updatedAt: now },
          update: { value: JSON.stringify({ secret }), updatedAt: now },
        }),
        4000,
        '2fa.enroll',
      );
      return jsonNoStore({ ok: true, secret, uri });
    }

    if (body.data.action === 'verify') {
      const pending = await withTimeout(
        studentDb(userId).userSyncItem.findUnique({
          where: { userId_key: { userId, key: PENDING_KEY } },
          select: { value: true },
        }),
        4000,
        '2fa.pending',
      );
      if (!pending) return jsonNoStore({ error: 'NO_PENDING_2FA_ENROLLMENT' }, 400);

      let secret = '';
      try {
        secret = (JSON.parse(pending.value) as { secret?: string }).secret ?? '';
      } catch {
        return jsonNoStore({ error: 'INVALID_PENDING_2FA' }, 400);
      }

      if (!verifyTotpCode(secret, body.data.code)) {
        return jsonNoStore({ error: 'INVALID_TOTP_CODE' }, 400);
      }

      const recoveryCode = crypto.randomBytes(8).toString('hex').toUpperCase();
      const record: StoredTwoFactor = {
        enabled: true,
        secret,
        recoveryHash: hashSecretArgon2id(recoveryCode),
        enrolledAt: now.toISOString(),
      };

      await withTimeout(
        asStudent(userId, async tx => {
          await tx.userSyncItem.upsert({
            where: { userId_key: { userId, key: ACTIVE_KEY } },
            create: { userId, key: ACTIVE_KEY, value: JSON.stringify(record), updatedAt: now },
            update: { value: JSON.stringify(record), updatedAt: now },
          });
          await tx.userSyncItem.deleteMany({ where: { userId, key: PENDING_KEY } });
        }),
        5000,
        '2fa.activate',
      );

      const response = jsonNoStore({ ok: true, enabled: true, enrolledAt: record.enrolledAt, recoveryCode });
      givePass(request, response, userId, record.enrolledAt);
      return response;
    }

    // Disable 2FA
    const existing = await withTimeout(
      studentDb(userId).userSyncItem.findUnique({
        where: { userId_key: { userId, key: ACTIVE_KEY } },
        select: { value: true },
      }),
      4000,
      '2fa.lookup',
    );
    if (!existing) return jsonNoStore({ error: 'TWO_FACTOR_NOT_ENABLED' }, 400);

    const setup = readSetup(existing.value);
    if (typeof setup === 'string') return jsonNoStore({ error: 'INVALID_2FA_STATE' }, 409);
    if (!checkSecondCode(setup, body.data.code)) return jsonNoStore({ error: 'INVALID_TOTP_CODE' }, 400);

    await withTimeout(
      studentDb(userId).userSyncItem.deleteMany({ where: { userId, key: { in: [ACTIVE_KEY, PENDING_KEY] } } }),
      4000,
      '2fa.disable',
    );
    const response = jsonNoStore({ ok: true, enabled: false });
    response.cookies.delete(TWO_FACTOR_COOKIE);
    return response;
  });
}
