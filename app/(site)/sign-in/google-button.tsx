'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { GoogleLink, GoogleMark } from '@/components/shell/google-link';
import { neonAuthClient } from '@/lib/auth/neon-client';
import { wrongHostMessage } from '@/components/shell/canonical-host-guard';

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
 * `direct` is the usual way once the project's own Google client is in Neon: our server talks to Google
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
  return direct ? <GoogleLink next={rest.next} className="btn btn-google btn-lg" /> : <BrowserButton {...rest} />;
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

  // A blocked network is found before the button is pressed, not after.
  useEffect(() => {
    if (googleClientId || !authOrigins.length) return;
    let cancelled = false;
    void canReach(authOrigins).then(ok => { if (!cancelled && !ok) setBlocked(true); });
    return () => { cancelled = true; };
  }, [googleClientId, authOrigins]);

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
      ) : !blocked && (
        <button type="button" className="btn btn-google btn-lg" onClick={() => void startRedirect()} disabled={busy}>
          <GoogleMark /> {busy ? 'Opening Google…' : 'Continue with Google'}
        </button>
      )}
      {blocked && (
        <div className="notice notice-warning" role="alert">
          <WifiOff size={16} aria-hidden="true" />
          <div>
            {/* Short, because it takes the button's place while someone may be reaching for the form below. */}
            <strong>Your network blocks Google sign-in. Use the email code below.</strong>
            <details>
              <summary className="small">Why, and what else you can do</summary>
              <p className="small">Some networks, including Jio, can&apos;t reach the service that completes Google sign-in. The email code works everywhere and signs you into the same account. Another Wi-Fi or mobile network also works.</p>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => void startRedirect(true)}>Try Google anyway</button>
            </details>
          </div>
        </div>
      )}
      {message && <p className="field-error" role="alert">{message}</p>}
    </div>
  );
}
