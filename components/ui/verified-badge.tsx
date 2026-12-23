import { ShieldCheck } from 'lucide-react';

/** Shown for accounts signed in with a JIIT college address (checked on the server). */
export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className="badge badge-accent verified-badge" title="Signed in with a JIIT college email">
      <ShieldCheck size={12} aria-hidden="true" /> {compact ? 'JIIT' : 'JIIT verified'}
    </span>
  );
}
