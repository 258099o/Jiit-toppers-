import 'server-only';

import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import { verifySecretArgon2id, verifyTotpCode } from '@/lib/auth/crypto-hardening.mjs';
import { passIsValid, readSetup, signPass, TWO_FACTOR_COOKIE, TWO_FACTOR_KEY, TWO_FACTOR_PASS_S, type TwoFactorSetup } from '@/lib/auth/two-factor-pass.mjs';
import { studentDb } from '@/lib/db/as-student';
import { limitAccount } from '@/lib/server/ip-throttle';

const signingSecret = () => process.env.NEON_AUTH_COOKIE_SECRET ?? '';

export async function getTwoFactorSetup(userId: string) {
  const item = await studentDb(userId).userSyncItem.findUnique({ where: { userId_key: { userId, key: TWO_FACTOR_KEY } }, select: { value: true } });
  return readSetup(item?.value);
}

/** True while an account with two-factor login on has not entered its code in this browser. */
export async function twoFactorPending(userId: string) {
  const setup = await getTwoFactorSetup(userId);
  if (setup === 'off') return false;
  if (setup === 'broken') return true;
  const pass = (await cookies()).get(TWO_FACTOR_COOKIE)?.value;
  return !passIsValid(pass, { secret: signingSecret(), userId, enrolledAt: setup.enrolledAt });
}

export function givePass(request: NextRequest, response: NextResponse, userId: string, enrolledAt: string) {
  response.cookies.set(TWO_FACTOR_COOKIE, signPass({ secret: signingSecret(), userId, enrolledAt }), secureCookieOptions(request, { maxAge: TWO_FACTOR_PASS_S, sameSite: 'lax' }));
}

/** Counted per account, so changing networks does not buy more guesses. */
export function limitCodeGuesses(userId: string) {
  return limitAccount('2fa', userId, 8, 15 * 60_000);
}

/** Which kind of code this is, or null when it is wrong. */
export function checkSecondCode(setup: TwoFactorSetup, code: string): 'totp' | 'recovery' | null {
  if (/^\d{6}$/.test(code)) return verifyTotpCode(setup.secret, code) ? 'totp' : null;
  return setup.recoveryHash && verifySecretArgon2id(code.toUpperCase(), setup.recoveryHash) ? 'recovery' : null;
}
