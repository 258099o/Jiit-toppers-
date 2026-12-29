'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap, KeyRound, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import { answered } from '@/lib/auth/answered.mjs';
import { isCollegeEmail } from '@/lib/auth/college-email.mjs';
import { neonAuthClient } from '@/lib/auth/neon-client';
import { wrongHostMessage } from '@/components/shell/canonical-host-guard';

/**
 * Passwordless email sign-in. One email carries both a sign-in link and a
 * 6-digit code, so a college inbox open on another device (phone, lab PC)
 * still works: type the code here. Responses stay generic so they never
 * reveal whether an account exists.
 */
const PENDING_KEY = 'jt-signin-pending';
const RESEND_AFTER_S = 60;

/** The address a code was sent to in this tab, so a reload goes back to the code step instead of sending another email. */
function readPending(): { email: string; at: number } | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? 'null');
    return value && typeof value.email === 'string' && Date.now() - value.at < 10 * 60_000 ? value : null;
  } catch { return null; }
}

export function SignInForm({ next, domains, collegeOnly }: { next: string; domains: string[]; collegeOnly: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const emailField = useEarlyTyping(email, setEmail);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const pending = readPending();
    if (!pending) return;
    const restore = window.setTimeout(() => { setEmail(pending.email); setSent(true); setSentAt(pending.at); }, 0);
    return () => window.clearTimeout(restore);
  }, []);
  useEffect(() => {
    if (!sent) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [sent]);
  const waitS = Math.max(0, Math.ceil((sentAt + RESEND_AFTER_S * 1000 - now) / 1000));
  const cleanEmail = email.trim().toLowerCase();
  const college = isCollegeEmail(cleanEmail, domains);
  const domainHint = domains.map(d => `@…${d}`).join(' or ');

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      setMessage('Enter a valid email address.');
      return;
    }
    if (collegeOnly && !college) {
      setMessage(`Use your college email (${domainHint}).`);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      // Neon Auth emails a 6-digit code; the account is created on first sign-in.
      // The request goes through our own /api/auth relay, so it works on every network.
      const { error } = await answered(neonAuthClient().emailOtp.sendVerificationOtp({ email: cleanEmail, type: 'sign-in' }));
      if (error?.status === 403 && wrongHostMessage()) setMessage(wrongHostMessage()!);
      else if (error) setMessage(error.status === 429 ? 'Sign-in emails are busy right now. Use Continue with Google above, which needs no email, or try again in a few minutes.' : 'We could not send a sign-in email. Use Continue with Google above, or try again later.');
      else {
        const at = Date.now();
        setSent(true); setCode(''); setSentAt(at);
        try { window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ email: cleanEmail, at })); } catch { /* storage blocked */ }
      }
    } catch {
      setMessage(wrongHostMessage() ?? 'Sign-in is temporarily unavailable. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,8}$/.test(token)) { setMessage('Enter the code from the email (6 digits).'); return; }
    setBusy(true);
    setMessage('');
    try {
      const { error } = await answered(neonAuthClient().signIn.emailOtp({ email: cleanEmail, otp: token }));
      if (error) { setMessage(error.status === 429 ? 'Too many tries with a code. Wait 15 minutes, or use Continue with Google above.' : 'That code is wrong or has expired. Request a new email if needed.'); return; }
      try { window.sessionStorage.removeItem(PENDING_KEY); } catch { /* storage blocked */ }
      router.replace(next);
      router.refresh();
    } catch {
      setMessage(wrongHostMessage() ?? 'Sign-in is temporarily unavailable. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="stack">
        <div className="row" role="status"><span className="icon-tile"><MailCheck size={20} aria-hidden="true" /></span><strong>Check {college ? 'your college inbox' : 'your inbox'}</strong></div>
        <p className="small muted">If {cleanEmail} can sign in, an email is on its way. Type the 6-digit code from it below. Check spam if it doesn&apos;t arrive.</p>
        <form className="stack stack-sm" onSubmit={verify} noValidate>
          <label className="field">
            <span><KeyRound size={14} aria-hidden="true" /> Code from the email</span>
            <input className="input otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} aria-invalid={Boolean(message) || undefined} onChange={e => setCode(e.target.value)} placeholder="123456" />
          </label>
          <Button variant="brand" type="submit" loading={busy} disabled={code.replace(/\s/g, '').length < 6}>Sign in with code</Button>
        </form>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="ghost" size="sm" onClick={() => void send()} disabled={busy || waitS > 0}>{waitS > 0 ? `Send again in ${waitS}s` : 'Send again'}</Button>
          <Button variant="ghost" size="sm" onClick={() => { setSent(false); setMessage(''); try { window.sessionStorage.removeItem(PENDING_KEY); } catch { /* storage blocked */ } }}>Use a different email</Button>
        </div>
        <p className="field-error" role="alert" aria-live="polite">{message}</p>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={send} noValidate>
      <label className="field">
        <span>{collegeOnly ? 'College email' : 'College or personal email'}</span>
        <input ref={emailField} className="input" id="signin-email" type="email" autoComplete="email" required maxLength={254} value={email} aria-invalid={Boolean(message) || undefined} onChange={event => setEmail(event.target.value)} placeholder={`enrollment@mail.${domains[0]}`} aria-describedby="signin-email-hint" />
        <span id="signin-email-hint" className="field-help">
          {college
            ? <span className="badge badge-accent"><GraduationCap size={12} aria-hidden="true" /> JIIT college email, you&apos;ll get the verified badge</span>
            : collegeOnly ? `Only college addresses (${domainHint}) can sign in.` : `Your college email (${domainHint}) gets a JIIT verified badge.`}
        </span>
      </label>
      <Button variant="brand" size="lg" type="submit" loading={busy} disabled={!email.trim()}>Email me a sign-in code</Button>
      <p className="field-error" role="alert" aria-live="polite">{message}</p>
    </form>
  );
}
