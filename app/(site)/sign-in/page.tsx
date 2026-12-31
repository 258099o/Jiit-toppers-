import './sign-in.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, RotateCw, Settings2, ShieldCheck } from 'lucide-react';
import { CampusNow } from '@/components/world/campus-now';
import { RegionBanner } from '@/components/landing/region-banner';
import { parseDomains } from '@/lib/auth/college-email.mjs';
import { safeRelativePath } from '@/lib/security/safe-redirect.mjs';
import { activeAuthProvider, getIdentity } from '@/lib/auth/identity';
import { directGoogleSignIn } from '@/lib/server/google-sign-in';
import { pageMetadata } from '@/lib/site/seo';
import { GoogleSignInButton } from './google-button';
import { SignInForm } from './sign-in-form';

/**
 * The addresses a browser visits during Neon's redirect sign-in: the branch's
 * auth host and the shared Google return host one level up. Not secrets.
 */
function neonAuthOrigins(baseUrl: string | undefined) {
  try {
    const { origin, hostname } = new URL(baseUrl ?? '');
    const shared = hostname.split('.').slice(1).join('.');
    return shared.startsWith('neonauth.') ? [origin, `https://${shared}`] : [origin];
  } catch {
    return [];
  }
}

/** What went wrong with the last attempt, and what to do about it. */
const PROBLEMS: Record<string, [title: string, detail: string]> = {
  auth_callback_failed: ['That link didn’t work.', 'It may have expired or already been used. Request a new one below.'],
  google_denied: ['Google sign-in was cancelled.', 'Nothing was shared. Try again, or get a code by email.'],
  google_expired: ['That sign-in took too long.', 'Google’s answer didn’t match an attempt from this browser. Press Continue with Google again.'],
  google_failed: ['Google sign-in didn’t go through.', 'Try again, or get a code by email. Both open the same account.'],
  google_unavailable: ['Google sign-in is unavailable right now.', 'Get a code by email instead. It opens the same account.'],
};

export const metadata: Metadata = {
  ...pageMetadata({ path: '/sign-in', title: 'Sign in', description: 'Sign in with your college Google account or an email code to keep your timetable, attendance plans and saved files on every device.' }),
  robots: { index: false },
};
export const dynamic = 'force-dynamic';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const provider = activeAuthProvider();
  const [identity, params, direct] = await Promise.all([getIdentity(), searchParams, directGoogleSignIn()]);
  const auth = {
    configured: provider !== null,
    reachable: identity.kind !== 'unavailable',
    email: identity.kind === 'ok' ? identity.identity.email : null,
  };
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || null;
  const authOrigins = neonAuthOrigins(process.env.NEON_AUTH_BASE_URL);
  const next = safeRelativePath(params.next, '/dashboard');
  const problem = typeof params.error === 'string' && Object.hasOwn(PROBLEMS, params.error) ? PROBLEMS[params.error] : null;
  const domains = parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS);
  const collegeOnly = process.env.NEXT_PUBLIC_COLLEGE_EMAIL_ONLY === 'true';

  return (
    <div className="container auth-wrap">
      <section className="card auth-card stack" aria-labelledby="signin-title">
        <div className="auth-art"><RegionBanner region="portal" /></div>
        <div className="stack stack-sm">
          <h1 id="signin-title" className="h2">Start your semester</h1>
          <p className="muted">Your timetable, plans and saved files on every device. Use your college Google account (ending in {domains[0]}) for the verified badge{collegeOnly ? '' : ', or any Gmail'}.</p>
        </div>
        {problem && !auth.email && <div className="notice notice-danger" role="alert"><AlertTriangle size={16} aria-hidden="true" /><div><strong>{problem[0]}</strong><p className="small">{problem[1]}</p></div></div>}
        {!auth.configured ? (
          <div className="notice notice-warning" role="status"><Settings2 size={16} aria-hidden="true" /><div><strong>Sign-in is not configured on this deployment.</strong><p className="small">Sign-in is unavailable here right now. No email has been sent.</p></div></div>
        ) : !auth.reachable ? (
          <div className="notice notice-warning" role="status"><AlertTriangle size={16} aria-hidden="true" /><div><strong>Sign-in is temporarily unavailable.</strong><p className="small">The sign-in service could not be reached from here. Your account is safe; try again in a minute. Meanwhile the <Link href="/calendar">calendar</Link>, <Link href="/mess">mess menu</Link> and <Link href="/campus?tab=hackathons">hackathons</Link> work without signing in.</p><a className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} href={`/sign-in?next=${encodeURIComponent(next)}`}><RotateCw size={14} aria-hidden="true" /> Try again</a></div></div>
        ) : auth.email ? (
          <div className="stack">
            <p>You&apos;re signed in as <strong>{auth.email}</strong>.</p>
            <div className="row" style={{ gap: 8 }}>
              <Link className="btn btn-brand" href={next}>Continue</Link>
              <form action="/auth/sign-out" method="post"><button className="btn btn-secondary" type="submit">Sign out</button></form>
            </div>
          </div>
        ) : (
          <div className="stack">
            <GoogleSignInButton next={next} authOrigins={authOrigins} googleClientId={googleClientId} direct={direct} />
            <div className="auth-divider" role="separator"><span>or</span></div>
            <SignInForm next={next} domains={domains} collegeOnly={collegeOnly} />
            <details>
              <summary className="small strong">Can’t get into your account?</summary>
              <ul className="small stack stack-sm" style={{ paddingLeft: 18, marginBlock: 10 }}>
                <li>There is no password to reset. Google and the email code open the same account when the address is the same, so if one does not work, use the other.</li>
                <li>No email? Check spam, then ask for a new code. Only the newest code works.</li>
                <li>Lost the mailbox, or left college? <Link href="/contact">Write to us</Link> from another address and say which email the account uses. We never ask for a password or a code.</li>
              </ul>
            </details>
          </div>
        )}
        <p className="tiny muted row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <ShieldCheck size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>An account doesn&apos;t imply JIIT affiliation or give access to university records. Your data stays private to you; see <Link href="/settings#data">data &amp; privacy</Link>.</span>
        </p>
        {/* Last, because it arrives late: anything it pushed down could move a button from under a tap. */}
        <CampusNow />
      </section>
    </div>
  );
}
