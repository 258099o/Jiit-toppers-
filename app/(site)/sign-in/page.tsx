import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, Settings2, ShieldCheck } from 'lucide-react';
import { RegionBanner } from '@/components/landing/region-banner';
import { parseDomains } from '@/lib/auth/college-email.mjs';
import { safeRelativePath } from '@/lib/security/safe-redirect.mjs';
import { getAuthStatus } from '@/lib/supabase/server';
import { GoogleSignInButton } from './google-button';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const [auth, params] = await Promise.all([getAuthStatus(), searchParams]);
  const next = safeRelativePath(params.next, '/dashboard');
  const callbackFailed = params.error === 'auth_callback_failed';
  const domains = parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS);
  const collegeOnly = process.env.NEXT_PUBLIC_COLLEGE_EMAIL_ONLY === 'true';

  return (
    <div className="container auth-wrap">
      <section className="card auth-card stack" aria-labelledby="signin-title">
        <RegionBanner region="portal" />
        <div className="stack stack-sm">
          <h1 id="signin-title" className="h2">Start your semester</h1>
          <p className="muted">Sign in with your JIIT college email (ending in {domains[0]}) to get the verified badge{collegeOnly ? '' : ', or use any personal email'}. We send a link and a code; no password to remember.</p>
        </div>
        {callbackFailed && <div className="notice notice-danger" role="alert"><AlertTriangle size={16} aria-hidden="true" /><div><strong>That link didn&apos;t work.</strong><p className="small">It may have expired or already been used. Request a new one below.</p></div></div>}
        {!auth.configured ? (
          <div className="notice notice-warning" role="status"><Settings2 size={16} aria-hidden="true" /><div><strong>Sign-in is not configured on this deployment.</strong><p className="small">Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>. No email has been sent.</p></div></div>
        ) : !auth.reachable ? (
          <div className="notice notice-warning" role="status"><AlertTriangle size={16} aria-hidden="true" /><div><strong>Sign-in is temporarily unavailable.</strong><p className="small">The authentication service could not be reached. Please try again shortly.</p></div></div>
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
            <GoogleSignInButton next={next} enabled={process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === 'true'} />
            <div className="auth-divider" role="separator"><span>or</span></div>
            <SignInForm next={next} domains={domains} collegeOnly={collegeOnly} />
          </div>
        )}
        <p className="tiny muted row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <ShieldCheck size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          An account doesn&apos;t imply JIIT affiliation or give access to university records. Your data stays private to you; see <Link href="/settings#data">data &amp; privacy</Link>.
        </p>
      </section>
    </div>
  );
}
