import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { checkSecondCode, getTwoFactorSetup, givePass, limitCodeGuesses } from '@/lib/auth/two-factor';
import { databaseUnavailable, guard, jsonNoStore, parseBody, trackApiTiming, withTimeout } from '@/lib/http/api';
import { isDatabaseConfigured } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ChallengeSchema = z.object({
  code: z.string().trim().min(6).max(32),
});

/** The second step of signing in. The only signed-in route open before it is done. */
export async function POST(request: NextRequest) {
  return trackApiTiming('/api/auth/2fa/challenge', request, async () => {
    const checked = await guard(request, { mutate: true, beforeSecondStep: true, rateLimit: { max: 15, windowMs: 60_000, strictAddress: true } });
    if (!checked.ok) return checked.response;
    if (!isDatabaseConfigured()) return databaseUnavailable();

    const body = await parseBody(request, ChallengeSchema, 2048, 'INVALID_2FA_CHALLENGE');
    if (!body.ok) return body.response;
    const over = await limitCodeGuesses(checked.user.id);
    if (over) return over;

    const setup = await withTimeout(getTwoFactorSetup(checked.user.id), 4000, '2fa.challenge.lookup');
    if (setup === 'off') return jsonNoStore({ error: 'TWO_FACTOR_NOT_ENABLED' }, 400);
    if (setup === 'broken') return jsonNoStore({ error: 'INVALID_2FA_STATE' }, 409);

    const method = checkSecondCode(setup, body.data.code);
    if (!method) return jsonNoStore({ error: 'INVALID_2FA_CODE' }, 401);
    const response = jsonNoStore({ ok: true, method });
    givePass(request, response, checked.user.id, setup.enrolledAt);
    return response;
  });
}
