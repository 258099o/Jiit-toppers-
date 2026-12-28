import 'server-only';

import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import { clientIdInGoogleUrl, googleAuthUrl, idTokenProblem, isFreshAttempt, newAttempt, SIGN_IN_MAX_AGE_S, type SignInAttempt } from '@/lib/auth/google-flow.mjs';
import { getNeonAuth } from '@/lib/auth/neon';
import { safeRelativePath } from '@/lib/security/safe-redirect.mjs';
import { keyFrom, open, seal } from '@/lib/server/sealed';

/**
 * "Continue with Google", finished on our own server.
 *
 * The browser only visits Google and this site. Neon's own redirect goes
 * through *.neon.tech, which some Indian networks (notably Jio) refuse to look
 * up. Google returns to /api/classroom/callback, the one address registered
 * with Google; the state prefix says which flow it belongs to.
 *
 * Neon only accepts a token made for the Google client saved in Neon Auth, so
 * this turns itself on when that is our client (see `neonUsesOurClient`) and
 * needs no setting. GOOGLE_SIGNIN_DIRECT="true" or "false" overrides the check.
 * Uses GOOGLE_SIGNIN_CLIENT_ID / _SECRET, or the Classroom client without them.
 */
const ATTEMPT_COOKIE = 'jt_google_signin';

export type GoogleSignInError = 'google_denied' | 'google_expired' | 'google_failed' | 'google_unavailable';

function googleSignInConfig() {
  if (process.env.GOOGLE_SIGNIN_DIRECT === 'false') return null;
  const clientId = (process.env.GOOGLE_SIGNIN_CLIENT_ID || process.env.GOOGLE_CLASSROOM_CLIENT_ID)?.trim();
  const clientSecret = (process.env.GOOGLE_SIGNIN_CLIENT_SECRET || process.env.GOOGLE_CLASSROOM_CLIENT_SECRET)?.trim();
  const secret = process.env.NEON_AUTH_COOKIE_SECRET ?? '';
  if (!clientId || !clientSecret || secret.length < 32) return null;
  return { clientId, clientSecret, key: keyFrom(`google-sign-in:${secret}`) };
}

/** Starts a sign-in on Neon that nobody finishes, only to read which Google client it names. */
async function neonUsesOurClient(clientId: string) {
  const base = process.env.NEON_AUTH_BASE_URL?.trim();
  if (!base) return false;
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://jiit-toppers.vercel.app').origin;
    const options = { cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(3_000) } as const;
    const started = await fetch(`${base.replace(/\/$/, '')}/sign-in/social`, {
      ...options, method: 'POST', headers: { 'Content-Type': 'application/json', Origin: site },
      body: JSON.stringify({ provider: 'google', callbackURL: `${site}/dashboard`, disableRedirect: true }),
    });
    const { url } = await started.json() as { url?: unknown };
    if (typeof url !== 'string') return false;
    const named = clientIdInGoogleUrl(url);
    if (named) return named === clientId;
    // Neon answers with its own address first, which then points at Google.
    if (new URL(url).origin !== new URL(base).origin) return false;
    const step = await fetch(url, options);
    return clientIdInGoogleUrl(step.headers.get('location')) === clientId;
  } catch {
    return false;
  }
}

let check: { at: number; value: Promise<boolean> } | null = null;

/** True when "Continue with Google" can go straight to Google. Asks Neon at most every ten minutes per server. */
export async function directGoogleSignIn() {
  const config = googleSignInConfig();
  if (!config) return false;
  if (process.env.GOOGLE_SIGNIN_DIRECT === 'true') return true;
  if (!check || Date.now() - check.at > 600_000) check = { at: Date.now(), value: neonUsesOurClient(config.clientId) };
  return check.value;
}

const redirectUri = (request: NextRequest) => `${request.nextUrl.origin}/api/classroom/callback`;

function backToSignIn(request: NextRequest, error: GoogleSignInError, next: string) {
  const url = new URL('/sign-in', request.nextUrl.origin);
  url.searchParams.set('error', error);
  if (next !== '/dashboard') url.searchParams.set('next', next);
  return NextResponse.redirect(url, 303);
}

export async function startGoogleSignIn(request: NextRequest) {
  const next = safeRelativePath(request.nextUrl.searchParams.get('next'), '/dashboard');
  const config = googleSignInConfig();
  if (!config || !(await directGoogleSignIn())) {
    const url = new URL('/sign-in', request.nextUrl.origin);
    url.searchParams.set('next', next);
    return NextResponse.redirect(url, 303);
  }
  const attempt = newAttempt(next);
  const response = NextResponse.redirect(googleAuthUrl({ clientId: config.clientId, redirectUri: redirectUri(request), attempt }), 303);
  response.headers.set('Cache-Control', 'no-store');
  response.cookies.set(ATTEMPT_COOKIE, seal(attempt, config.key), secureCookieOptions(request, { maxAge: SIGN_IN_MAX_AGE_S, sameSite: 'lax' }));
  return response;
}

function sameText(a: string, b: string) {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Logs why an attempt failed without anything that identifies the student. */
function report(step: string, detail: string | number) {
  console.warn(JSON.stringify({ level: 'warn', event: 'google_sign_in_failed', step, detail }));
}

export async function finishGoogleSignIn(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const config = googleSignInConfig();
  const attempt = config ? open<SignInAttempt>(request.cookies.get(ATTEMPT_COOKIE)?.value, config.key) : null;
  const next = safeRelativePath(attempt?.next, '/dashboard');

  const finish = (response: NextResponse, sessionCookies: string[] = []) => {
    response.headers.set('Cache-Control', 'no-store');
    // Before the session cookies: changing response.cookies rewrites the header they are added to.
    response.cookies.delete(ATTEMPT_COOKIE);
    for (const cookie of sessionCookies) response.headers.append('Set-Cookie', cookie);
    return response;
  };
  const fail = (error: GoogleSignInError) => finish(backToSignIn(request, error, next));

  const auth = getNeonAuth();
  if (!config || !auth) return fail('google_unavailable');
  if (!isFreshAttempt(attempt) || !sameText(attempt.state, params.get('state') ?? '')) return fail('google_expired');
  if (params.get('error') === 'access_denied') return fail('google_denied');
  const code = params.get('code');
  if (!code) { report('return', params.get('error')?.slice(0, 40) ?? 'no code'); return fail('google_failed'); }

  try {
    const exchange = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, code_verifier: attempt.verifier, client_id: config.clientId, client_secret: config.clientSecret,
        redirect_uri: redirectUri(request), grant_type: 'authorization_code',
      }),
    });
    const token = await exchange.json().catch(() => null) as { id_token?: unknown } | null;
    if (!exchange.ok || typeof token?.id_token !== 'string') { report('exchange', exchange.status); return fail('google_failed'); }
    const problem = idTokenProblem(token.id_token, { clientId: config.clientId, nonce: attempt.nonce });
    if (problem) { report('token', problem); return fail('google_failed'); }

    // Through the same relay the browser uses, as a request from this site: the
    // incoming one carries Google as its referrer, which the service refuses.
    const { origin } = request.nextUrl;
    const headers = new Headers({ 'Content-Type': 'application/json', Origin: origin });
    for (const name of ['user-agent', 'x-forwarded-for', 'x-real-ip']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const relayed = await auth.handler().POST(
      new Request(`${origin}/api/auth/sign-in/social`, {
        method: 'POST', headers,
        body: JSON.stringify({ provider: 'google', idToken: { token: token.id_token }, callbackURL: `${origin}${next}` }),
      }),
      { params: Promise.resolve({ path: ['sign-in', 'social'] }) },
    );
    const session = await relayed.json().catch(() => null) as { user?: unknown } | null;
    const sessionCookies = relayed.headers.getSetCookie();
    if (!relayed.ok || !session?.user || !sessionCookies.some(cookie => cookie.includes('session_token='))) {
      report('session', relayed.status);
      return fail(relayed.status >= 500 ? 'google_unavailable' : 'google_failed');
    }
    return finish(NextResponse.redirect(new URL(next, origin), 303), sessionCookies);
  } catch (error) {
    report('network', error instanceof Error ? error.name : 'unknown');
    return fail('google_unavailable');
  }
}
