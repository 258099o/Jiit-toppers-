'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { rateLimitText } from '@/lib/client/api-errors.mjs';
import { Copy, KeyRound, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

export function TwoFactorPanel() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [enrolledAt, setEnrolledAt] = useState<string | null>(null);
  const [pendingUri, setPendingUri] = useState('');
  const [pendingSecret, setPendingSecret] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/2fa', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then((data: { enabled?: boolean; enrolledAt?: string | null } | null) => {
        if (!active || !data) return;
        setEnabled(Boolean(data.enabled));
        setEnrolledAt(data.enrolledAt ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function startEnroll() {
    setError('');
    setRecoveryCode('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'enroll' }),
      });
      const data = (await res.json()) as { secret?: string; uri?: string; error?: string; message?: string };
      if (!res.ok || !data.secret || !data.uri) {
        const msg = rateLimitText(data) ?? (data.error === 'DATABASE_UNAVAILABLE' ? 'Database is unavailable right now.' : 'Could not start 2FA setup.');
        setError(msg);
        toast.error('2FA setup failed', msg);
        return;
      }
      setPendingSecret(data.secret);
      setPendingUri(data.uri);
      toast.info('Authenticator secret ready', 'Add the key to your authenticator app and enter the 6-digit code.');
    } catch {
      setError('Network error while starting 2FA setup.');
      toast.error('Network error', 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    const clean = code.trim();
    // Turning it off also takes the recovery code, for a lost phone.
    if (enabled ? clean.length < 6 : !/^\d{6}$/.test(clean)) {
      setError(enabled ? 'Enter the 6-digit code from your authenticator app, or your recovery code.' : 'Enter the 6-digit code from your authenticator app.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const action = enabled ? 'disable' : 'verify';
      const res = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, code: clean }),
      });
      const data = (await res.json()) as { ok?: boolean; enabled?: boolean; enrolledAt?: string; recoveryCode?: string; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        const msg = rateLimitText(data) ?? (data.error === 'INVALID_TOTP_CODE' ? 'That 6-digit code did not match. Check your device clock and try again.' : 'Could not update 2FA settings.');
        setError(msg);
        toast.error('Verification failed', msg);
        return;
      }
      setEnabled(Boolean(data.enabled));
      setEnrolledAt(data.enrolledAt ?? null);
      setPendingSecret('');
      setPendingUri('');
      setCode('');
      if (data.recoveryCode) setRecoveryCode(data.recoveryCode);
      toast.success(data.enabled ? 'Two-factor login enabled' : 'Two-factor login disabled');
    } catch {
      setError('Network error while verifying 2FA code.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="small muted">Checking two-factor authentication status…</p>;
  }

  return (
    <div className="stack stack-sm">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div className="row" style={{ gap: 8 }}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span className="small strong">
            {enabled ? 'TOTP Two-Factor Authentication is enabled' : 'TOTP Two-Factor Authentication is off'}
          </span>
        </div>
        {!enabled && !pendingSecret && (
          <button type="button" className="btn btn-primary btn-sm" onClick={startEnroll} disabled={submitting}>
            <KeyRound size={14} aria-hidden="true" /> Set up 2FA
          </button>
        )}
      </div>

      {enrolledAt && enabled && (
        <p className="small muted" style={{ margin: 0 }}>
          Enrolled on {new Date(enrolledAt).toLocaleDateString()}.
        </p>
      )}

      {recoveryCode && (
        <div className="callout" role="status">
          <strong>Save your one-time recovery code:</strong> <code>{recoveryCode}</code>
        </div>
      )}

      {pendingSecret && !enabled && (
        <div className="stack stack-xs callout">
          <p className="small" style={{ margin: 0 }}>
            Add this secret to Google Authenticator, 1Password, or Bitwarden: <code>{pendingSecret}</code>
          </p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                navigator.clipboard?.writeText(pendingUri);
                toast.info('Copied otpauth URI');
              }}
            >
              <Copy size={14} aria-hidden="true" /> Copy otpauth URI
            </button>
          </div>
        </div>
      )}

      {(pendingSecret || enabled) && (
        <form onSubmit={handleVerify} className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className="stack stack-xs" style={{ flex: '1 1 180px' }}>
            <span className="small strong">{enabled ? 'Enter 6-digit code to disable 2FA' : 'Enter 6-digit verification code'}</span>
            <input
              type="text"
              inputMode={enabled ? 'text' : 'numeric'}
              maxLength={enabled ? 32 : 6}
              value={code}
              onChange={e => setCode(enabled ? e.target.value.trim() : e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              aria-invalid={Boolean(error)}
              className="input"
              required
            />
          </label>
          <button type="submit" className={enabled ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'} disabled={submitting}>
            {submitting ? 'Verifying…' : enabled ? 'Disable 2FA' : 'Verify & Enable'}
          </button>
        </form>
      )}

      {error && (
        <p className="small" role="alert" style={{ color: '#b91c1c', margin: 0 }}>
          {error}
        </p>
      )}
    </div>
  );
}
