'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { neonAuthClient } from '@/lib/auth/neon-client';
import { wrongHostMessage } from '@/components/shell/canonical-host-guard';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

type GoogleId = {
  accounts: { id: {
    initialize: (options: Record<string, unknown>) => void;
    renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
  } };
};
declare global { interface Window { google?: GoogleId } }

const GSI_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleScript(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const script = existing ?? Object.assign(document.createElement('script'), { src: GSI_SRC, async: true, defer: true });
    script.addEventListener('load', () => (window.google ? resolve(window.google) : reject(new Error('gsi'))));
    script.addEventListener('error', () => reject(new Error('gsi')));
    if (!existing) document.head.appendChild(script);
  });
}

/** True if this browser can open every address; false on a DNS block or no network. */
async function canReach(origins: string[]) {
  const probe = (origin: string) => fetch(origin, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(5_000) }).then(() => true, () => false);
  return (await Promise.all(origins.map(probe))).every(Boolean);
}

function focusEmail() {
  const input = document.getElementById('signin-email') as HTMLInputElement | null;
  input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  input?.focus({ preventScroll: true });
}

/**
 * Google sign-in through Neon Auth.
 *
 * `direct` (GOOGLE_SIGNIN_DIRECT) is the usual way: our server talks to Google
 * and Neon, so the browser only visits Google and this site, and it needs no
 * script from Google. It wins over the two older ways below.
 *
 * With NEXT_PUBLIC_GOOGLE_CLIENT_ID set (the project's own Google OAuth client,
 * also added to Neon Auth as the Google provider), Google's button returns a
 * signed ID token here and our /api/auth relay exchanges it for a session, so
 * the browser only ever talks to Google and this site.
 *
 * Without it, Neon's redirect flow is used. That flow sends the browser to
 * *.neon.tech, which some Indian networks (notably Jio's DNS) refuse to look
 * up, so the address is checked first and students are pointed to the email
 * code instead of a "site can't be reached" page.
 */
export function GoogleSignInButton({ direct, ...rest }: { next: string; authOrigins: string[]; googleClientId: string | null; direct: boolean }) {
  return direct ? <DirectButton next={rest.next} /> : <BrowserButton {...rest} />;
}

function DirectButton({ next }: { next: string }) {
  const [opening, setOpening] = useState(false);
  // Coming back with the browser's Back button restores this page as it was left.
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  return (
    <a className="btn btn-google btn-lg" href={`/api/sign-in/google?next=${encodeURIComponent(next)}`} aria-busy={opening || undefined}
      onClick={event => { if (opening) event.preventDefault(); else if (!event.ctrlKey && !event.metaKey && !event.shiftKey) setOpening(true); }}>
      <GoogleMark /> {opening ? 'Opening Google…' : 'Continue with Google'}
    </a>
  );
}

function BrowserButton({ next, authOrigins, googleClientId }: { next: string; authOrigins: string[]; googleClientId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState('');
  const [gsiReady, setGsiReady] = useState(false);
  const slot = useRef<HTMLDivElement | null>(null);
  const callbackURL = useCallback(() => new URL(next, window.location.origin).toString(), [next]);

  // Google's own button: ID token -> our relay -> Neon session cookie.
  useEffect(() => {
    if (!googleClientId) return;
    let cancelled = false;
    loadGoogleScript().then(google => {
      if (cancelled || !slot.current) return;
      google.accounts.id.initialize({
        client_id: googleClientId,
        ux_mode: 'popup',
        auto_select: false,
        context: 'signin',
        callback: async ({ credential }: { credential?: string }) => {
          if (!credential) { setMessage('Google didn’t return an account. Try again, or use the email code.'); return; }
          setBusy(true);
          setMessage('');
          try {
            const { data, error } = await neonAuthClient().signIn.social({ provider: 'google', idToken: { token: credential }, callbackURL: callbackURL() });
            if (error || !data || !('user' in data)) throw new Error('rejected');
            window.location.assign(next);
          } catch {
            setBusy(false);
            setMessage('Google sign-in didn’t go through. Use the email code below, it works on every network.');
          }
        },
      });
      google.accounts.id.renderButton(slot.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width: Math.min(slot.current.clientWidth || 320, 400) });
      setGsiReady(true);
    }).catch(() => { if (!cancelled) setMessage('Google’s sign-in button couldn’t load. Use the email code below.'); });
    return () => { cancelled = true; };
  }, [googleClientId, next, callbackURL]);

  async function startRedirect(skipCheck = false) {
    setBusy(true);
    setMessage('');
    if (!skipCheck && authOrigins.length && !(await canReach(authOrigins))) {
      setBlocked(true);
      setBusy(false);
      focusEmail();
      return;
    }
    try {
      const { error } = await neonAuthClient().signIn.social({ provider: 'google', callbackURL: callbackURL() });
      if (error) { setMessage(wrongHostMessage() ?? 'Google sign-in could not start. Use the email code instead.'); setBusy(false); }
    } catch {
      setMessage(wrongHostMessage() ?? 'Google sign-in is temporarily unavailable. Use the email code instead.');
      setBusy(false);
    }
  }

  return (
    <div className="stack stack-sm">
      {googleClientId ? (
        <>
          <div ref={slot} className="gsi-slot" aria-busy={!gsiReady || busy} />
          {busy && <p className="tiny muted" role="status">Signing you in…</p>}
        </>
      ) : (
        <button type="button" className="btn btn-google btn-lg" onClick={() => void startRedirect()} disabled={busy}>
          <GoogleMark /> {busy ? 'Opening Google…' : 'Continue with Google'}
        </button>
      )}
      {blocked && (
        <div className="notice notice-warning" role="alert">
          <WifiOff size={16} aria-hidden="true" />
          <div>
            <strong>Your network is blocking Google sign-in.</strong>
            <p className="small">Some networks, including Jio, can&apos;t reach the service that completes Google sign-in. Use the email code below instead; it works everywhere and signs you into the same account. Or switch to another Wi-Fi or mobile data.</p>
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => void startRedirect(true)}>Try Google anyway</button>
          </div>
        </div>
      )}
      {message && <p className="field-error" role="alert">{message}</p>}
    </div>
  );
}
