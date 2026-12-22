'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap, KeyRound, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { isCollegeEmail } from '@/lib/auth/college-email.mjs';
import { neonAuthClient } from '@/lib/auth/neon-client';
import { createClient } from '@/lib/supabase/client';

/**
 * Passwordless email sign-in. One email carries both a sign-in link and a
 * 6-digit code, so a college inbox open on another device (phone, lab PC)
 * still works: type the code here. Responses stay generic so they never
 * reveal whether an account exists.
 */
export function SignInForm({ next, domains, collegeOnly, provider }: { next: string; domains: string[]; collegeOnly: boolean; provider: 'neon' | 'supabase' }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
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
      let error: { status?: number } | null = null;
      if (provider === 'neon') {
        // Neon Auth emails a 6-digit code; the account is created on first sign-in.
        ({ error } = await neonAuthClient().emailOtp.sendVerificationOtp({ email: cleanEmail, type: 'sign-in' }));
      } else {
        const callback = new URL('/auth/callback', window.location.origin);
        callback.searchParams.set('next', next);
        ({ error } = await createClient().auth.signInWithOtp({ email: cleanEmail, options: { emailRedirectTo: callback.toString(), shouldCreateUser: true } }));
      }
      if (error) setMessage(error.status === 429 ? 'Too many sign-in emails were requested. Please wait a few minutes.' : 'We could not send a sign-in email. Check the address and try again later.');
      else { setSent(true); setCode(''); }
    } catch {
      setMessage('Sign-in is temporarily unavailable. Please try again later.');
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
      const { error } = provider === 'neon'
        ? await neonAuthClient().signIn.emailOtp({ email: cleanEmail, otp: token })
        : await createClient().auth.verifyOtp({ email: cleanEmail, token, type: 'email' });
      if (error) { setMessage('That code is wrong or has expired. Request a new email if needed.'); return; }
      router.replace(next);
      router.refresh();
    } catch {
      setMessage('Sign-in is temporarily unavailable. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="stack">
        <div className="row" role="status"><span className="icon-tile"><MailCheck size={20} aria-hidden="true" /></span><strong>Check {college ? 'your college inbox' : 'your inbox'}</strong></div>
        <p className="small muted">If {cleanEmail} can sign in, an email is on its way. {provider === 'neon' ? 'Type the 6-digit code from it below.' : 'Open the link on this device, or type the code from it below.'} Check spam if it doesn&apos;t arrive.</p>
        <form className="stack stack-sm" onSubmit={verify} noValidate>
          <label className="field">
            <span><KeyRound size={14} aria-hidden="true" /> Code from the email</span>
            <input className="input otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={e => setCode(e.target.value)} placeholder="123456" />
          </label>
          <Button variant="brand" type="submit" loading={busy} disabled={code.replace(/\s/g, '').length < 6}>Sign in with code</Button>
        </form>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="ghost" size="sm" onClick={() => void send()} disabled={busy}>Send again</Button>
          <Button variant="ghost" size="sm" onClick={() => { setSent(false); setMessage(''); }}>Use a different email</Button>
        </div>
        <p className="field-error" role="alert" aria-live="polite">{message}</p>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={send} noValidate>
      <label className="field">
        <span>{collegeOnly ? 'College email' : 'College or personal email'}</span>
        <input className="input" id="signin-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder={`enrollment@mail.${domains[0]}`} aria-describedby="signin-email-hint" />
        <span id="signin-email-hint" className="field-help">
          {college
            ? <span className="badge badge-accent"><GraduationCap size={12} aria-hidden="true" /> JIIT college email, you&apos;ll get the verified badge</span>
            : collegeOnly ? `Only college addresses (${domainHint}) can sign in.` : `Your college email (${domainHint}) gets a JIIT verified badge.`}
        </span>
      </label>
      <Button variant="brand" size="lg" type="submit" loading={busy} disabled={!email.trim()}>{provider === 'neon' ? 'Email me a sign-in code' : 'Email me a sign-in link and code'}</Button>
      <p className="field-error" role="alert" aria-live="polite">{message}</p>
    </form>
  );
}
