'use client';

import { useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/interactive';

const MESSAGES: Record<string, string> = {
  INVALID_2FA_CODE: 'That code didn’t match. Check the time on your phone and use the newest code.',
  RATE_LIMITED: 'Too many tries. Wait 15 minutes, then try again.',
  INVALID_2FA_STATE: 'Your two-factor setup can’t be read. Contact us from the Contact page.',
};

/** Asks for the second code before anything personal is shown. */
export function TwoFactorChallenge() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = code.replace(/\s/g, '');
    if (clean.length < 6) { setMessage('Enter the 6-digit code from your authenticator app, or your recovery code.'); return; }
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/2fa/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: clean }) });
      if (response.ok) { window.location.reload(); return; }
      const { error } = await response.json().catch(() => ({ error: '' })) as { error?: string };
      setMessage(MESSAGES[error ?? ''] ?? 'The code couldn’t be checked right now. Try again in a moment.');
    } catch {
      setMessage('The code couldn’t be checked. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <section className="card stack" aria-labelledby="second-step-title" style={{ maxWidth: 460 }}>
      <div className="row"><span className="icon-tile"><ShieldCheck size={20} aria-hidden="true" /></span><h2 id="second-step-title" className="h3">One more step</h2></div>
      <p className="small muted">Two-factor login is on for this account. Enter the 6-digit code from your authenticator app, or your recovery code.</p>
      <form className="stack stack-sm" onSubmit={submit} noValidate>
        <label className="field">
          <span>Two-factor code</span>
          <input className="input otp-input" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={32} value={code} onChange={event => setCode(event.target.value)} aria-invalid={Boolean(message) || undefined} aria-describedby="second-step-message" />
        </label>
        <p id="second-step-message" className="field-error" role="alert">{message}</p>
        <Button variant="brand" type="submit" loading={busy} disabled={!code.trim()}>Continue</Button>
      </form>
      <form action="/auth/sign-out" method="post"><button className="btn btn-ghost btn-sm" type="submit">Sign out</button></form>
    </section>
  );
}
