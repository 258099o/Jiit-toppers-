'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { request } from '@/lib/client/request';
import { savePortalSession } from '@/lib/client/portal-store';
import { autofillProfile, describeFilled } from '@/lib/client/autofill';
import { useToast } from '@/components/ui/toast';
import { useRouter } from 'next/navigation';
import type { PortalSession } from '@/lib/portal/protocol.mjs';

type Captcha = { hidden: string; image: string };

const ERRORS: Record<string, string> = {
  RATE_LIMITED: 'Too many attempts from this network. Wait ten minutes and try again.',
  PORTAL_UNREACHABLE: 'The JIIT portal is not responding right now. Try again in a little while.',
  PORTAL_UNAVAILABLE: 'The JIIT portal is temporarily down. Try again later.',
  PORTAL_BAD_RESPONSE: 'The JIIT portal sent an unexpected reply. Try again.',
  ORIGIN_NOT_ALLOWED: 'This request was blocked for your security. Reload the page and try again.',
  NETWORK_ERROR: 'You appear to be offline.',
};

function imageSrc(base64: string) {
  return `data:${base64.startsWith('/9j') ? 'image/jpeg' : 'image/png'};base64,${base64}`;
}

/** Sign in to the JIIT student portal with the student's own credentials and the portal's own captcha. */
const REMEMBER_KEY = 'jiit-toppers:portal-enrollment:v1';

export function PortalConnect({ suggestedEnrollment = null }: { suggestedEnrollment?: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [enrollment, setEnrollment] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [answer, setAnswer] = useState('');
  const [captcha, setCaptcha] = useState<Captcha | null>(null);
  const [captchaError, setCaptchaError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(false);
  const [stayConnected, setStayConnected] = useState(true);

  const loadCaptcha = useCallback(async () => {
    setCaptchaError('');
    setAnswer('');
    const result = await request<Captcha>('/api/portal/captcha');
    if (result.ok) setCaptcha(result.data);
    else { setCaptcha(null); setCaptchaError(ERRORS[result.error] ?? 'Could not load the captcha from the JIIT portal.'); }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadCaptcha);
  }, [loadCaptcha]);

  // Only the enrollment number is ever remembered, and only on this device.
  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const saved = window.localStorage.getItem(REMEMBER_KEY);
        if (saved) { setEnrollment(saved); setRemember(true); }
        // A JIIT mailbox is named after the enrollment number, so start with that.
        else if (suggestedEnrollment) setEnrollment(current => current || suggestedEnrollment);
      } catch { /* storage blocked */ }
    });
  }, [suggestedEnrollment]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!captcha) return;
    setBusy(true);
    setError('');
    const result = await request<{ session: PortalSession }>('/api/portal/login', {
      method: 'POST',
      body: { enrollment: enrollment.trim(), password, captcha: answer.trim(), hidden: captcha.hidden },
    });
    setBusy(false);
    if (result.ok) {
      setPassword('');
      try {
        if (remember) window.localStorage.setItem(REMEMBER_KEY, enrollment.trim());
        else window.localStorage.removeItem(REMEMBER_KEY);
      } catch { /* storage blocked */ }
      savePortalSession(result.data.session, { stayConnected });
      void autofillProfile({ name: result.data.session.name }).then(filled => {
        if (!filled.length) return;
        toast.success('Profile filled in', describeFilled(filled));
        router.refresh();
      });
      return;
    }
    const portalMessage = result.message;
    setError(result.issues?.[0]?.message ?? (result.error === 'PORTAL_REJECTED' ? `JIIT portal: ${portalMessage ?? 'sign-in was rejected. Check your details and the captcha.'}` : ERRORS[result.error] ?? 'Could not connect. Try again.'));
    setPassword('');
    void loadCaptcha();
  };

  return (
    <div className="portal-connect">
      <form className="card stack portal-connect-form" onSubmit={submit} noValidate aria-labelledby="portal-connect-title">
        <div className="row" style={{ gap: 12, flexWrap: 'nowrap' }}>
          <span className="icon-tile" aria-hidden="true"><LockKeyhole size={20} /></span>
          <div>
            <h2 id="portal-connect-title" className="h4">Connect your JIIT portal</h2>
            <p className="small muted">Use the same enrollment number and password you use on the official student portal.</p>
          </div>
        </div>
        <label className="field">
          <span>Enrollment number</span>
          <input className="input" inputMode="text" autoComplete="username" required maxLength={32} value={enrollment} onChange={e => setEnrollment(e.target.value)} placeholder="e.g. 9923103xxx" />
        </label>
        <label className="field">
          <span>Portal password</span>
          <div className="input-affix">
            <input className="input" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required maxLength={128} value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        <div className="field">
          <span id="captcha-label">Captcha from the portal</span>
          <div className="portal-captcha">
            <div className="portal-captcha-image" aria-live="polite">
              {captcha
                // A one-time data: URI captcha; next/image cannot optimise it.
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={imageSrc(captcha.image)} alt="Captcha characters to type" width={210} height={44} />
                : <span className="small muted">{captchaError || 'Loading captcha…'}</span>}
            </div>
            <button type="button" className="btn btn-secondary btn-sm btn-icon" onClick={() => void loadCaptcha()} aria-label="Load a new captcha"><RefreshCw size={15} /></button>
          </div>
          <input className="input" aria-labelledby="captcha-label" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={12} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Type the characters above" />
        </div>
        <label className="check"><input type="checkbox" checked={stayConnected} onChange={e => setStayConnected(e.target.checked)} /> <span>Stay connected on this device and sync automatically until JIIT ends the session</span></label>
        <label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> <span>Remember my enrollment number on this device (never the password)</span></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <Button variant="brand" size="lg" type="submit" loading={busy} disabled={!captcha || !enrollment.trim() || !password || !answer.trim()}>Connect securely</Button>
      </form>

      <aside className="portal-trust stack" aria-label="How your password is handled">
        <h3 className="h5 row"><ShieldCheck size={18} aria-hidden="true" /> How this works</h3>
        <ol className="portal-steps">
          <li><strong>You sign in to JIIT, not to us.</strong> Your details go over HTTPS to the official student portal through a relay on this site, because the portal blocks direct requests from other websites.</li>
          <li><strong>Your password is never stored.</strong> It is used once to start a portal session and then discarded. It is not logged or saved anywhere.</li>
          <li><strong>Your data stays in this browser.</strong> With “Stay connected” the portal session is kept on this device so attendance syncs on its own until JIIT ends the session; without it, it lasts only for this tab. Disconnect forgets it at once.</li>
          <li><strong>Read-only.</strong> This connection can only read attendance, exam schedules and grades. It cannot change anything on the portal.</li>
        </ol>
        <p className="tiny muted">JIIT Toppers is an independent student project and is not affiliated with JIIT. If you would rather not connect, every calculator on this site also works with numbers you type in.</p>
      </aside>
    </div>
  );
}
