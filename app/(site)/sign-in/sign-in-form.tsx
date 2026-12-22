'use client';

import { useState, type FormEvent } from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { createClient } from '@/lib/supabase/client';

/** Passwordless email sign-in. The response is generic so it never reveals whether an account exists. */
export function SignInForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      setMessage('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const supabase = createClient();
      const callback = new URL('/auth/callback', window.location.origin);
      callback.searchParams.set('next', next);
      const { error } = await supabase.auth.signInWithOtp({ email: cleanEmail, options: { emailRedirectTo: callback.toString(), shouldCreateUser: true } });
      if (error) setMessage(error.status === 429 ? 'Too many sign-in emails were requested. Please wait a few minutes.' : 'We could not send a sign-in link. Check the address and try again later.');
      else setSent(true);
    } catch {
      setMessage('Sign-in is temporarily unavailable. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="stack" role="status">
        <div className="row"><span className="icon-tile"><MailCheck size={20} aria-hidden="true" /></span><strong>Check your inbox</strong></div>
        <p className="small muted">If {email.trim()} can sign in, a secure link is on its way. It expires soon, so open it on this device. Check spam if it doesn&apos;t arrive.</p>
        <Button variant="ghost" onClick={() => setSent(false)} style={{ justifySelf: 'start' }}>Use a different email</Button>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <label className="field">
        <span>Email address</span>
        <input className="input" id="signin-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
      </label>
      <Button variant="brand" size="lg" type="submit" loading={busy} disabled={!email.trim()}>Email me a sign-in link</Button>
      <p className="field-error" role="alert" aria-live="polite">{message}</p>
    </form>
  );
}
