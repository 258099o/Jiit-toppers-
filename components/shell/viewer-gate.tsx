import Link from 'next/link';
import { AlertTriangle, Lock, Settings2 } from 'lucide-react';
import type { Viewer } from '@/lib/auth/viewer';
import { GoogleLink } from './google-link';
import { TwoFactorChallenge } from './two-factor-challenge';

/**
 * Explains why personal data is not shown: signed out, auth not configured,
 * or a backend problem. Never pretends data exists.
 */
export function ViewerGate({ viewer, next, feature, action }: { viewer: Viewer; next: string; feature: string; /** Replaces "see your {feature}" when signing in is for doing something, e.g. "write a post". */ action?: string }) {
  if (viewer.state === 'unconfigured') {
    return (
      <div className="notice notice-warning" role="status">
        <Settings2 size={18} aria-hidden="true" />
        <div>
          <strong>Sign-in is not configured on this deployment.</strong>
          <p className="small">Personal {feature} are unavailable on this deployment because sign-in is not set up. Tools that run in your browser still work.</p>
        </div>
      </div>
    );
  }
  if (viewer.state === 'unavailable') {
    return (
      <div className="notice notice-danger" role="alert">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>The sign-in service could not be reached.</strong>
          <p className="small">Your {feature} are safe. Please try again in a moment.</p>
        </div>
      </div>
    );
  }
  if (viewer.state === 'signed-out') {
    return (
      <div className="card card-gradient row-between">
        <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <span className="icon-tile"><Lock size={20} aria-hidden="true" /></span>
          <div>
            <strong>{viewer.problem === 'SESSION_EXPIRED' ? 'Your session expired' : `Sign in to ${action ?? `see your ${feature}`}`}</strong>
            <p className="small muted">Your records are private to your account and are never shared with other students.</p>
          </div>
        </div>
        <div className="gate-actions">
          <GoogleLink next={next} />
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="link small gate-code">Use an email code</Link>
        </div>
      </div>
    );
  }
  if (viewer.problem === 'TWO_FACTOR_REQUIRED') return <TwoFactorChallenge />;
  if (!viewer.user) {
    const copy = viewer.problem === 'VERIFIED_EMAIL_REQUIRED'
      ? 'Verify your email address to use personal features.'
      : viewer.problem === 'COLLEGE_EMAIL_REQUIRED'
        ? 'This site is for JIIT students. Sign out and sign in with your college email (ending in jiit.ac.in).'
      : viewer.problem === 'ACCOUNT_LINK_CONFLICT'
        ? 'This email is already linked to another sign-in method. Contact a moderator to resolve it.'
        : 'The application database is unavailable right now. Nothing was changed.';
    return (
      <div className="notice notice-warning" role="status">
        <AlertTriangle size={18} aria-hidden="true" />
        <div><strong>Your {feature} are unavailable</strong><p className="small">{copy}</p></div>
      </div>
    );
  }
  return null;
}
