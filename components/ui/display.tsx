import { ExternalLink, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** Server-safe presentational primitives shared by every page. */

export function PageHeader({
  trail,
  eyebrow,
  title,
  lead,
  actions,
  children,
}: {
  /** Where this page sits, outermost first. The page itself comes last, without a link. */
  trail?: { label: string; href?: string }[];
  /** Optional small label above the title; leave out when it would repeat it. */
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head-inner">
        <div className="page-head-text">
          {trail && (
            <nav className="trail" aria-label="Breadcrumb">
              <ol>{trail.map(({ label, href }) => <li key={label}>{href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}</li>)}</ol>
            </nav>
          )}
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
          {actions && <div className="page-head-actions">{actions}</div>}
        </div>
      </div>
      {children}
    </header>
  );
}

export function SectionHeader({ title, description, actions, id }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; id?: string }) {
  return (
    <div className="section-head">
      <div>
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="empty" role="status">
      <span className="empty-icon" aria-hidden="true"><Icon size={22} /></span>
      <p className="empty-title">{title}</p>
      {description && <p>{description}</p>}
      {children && <div className="form-actions">{children}</div>}
    </div>
  );
}

export function Skeleton({ height = 16, width = '100%', radius }: { height?: number | string; width?: number | string; radius?: number }) {
  return <span className="skeleton" style={{ display: 'block', height, width, borderRadius: radius }} aria-hidden="true" />;
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card stack stack-sm" aria-hidden="true">
      <Skeleton height={20} width="45%" />
      {Array.from({ length: lines }, (_, index) => <Skeleton key={index} height={12} width={`${90 - index * 12}%`} />)}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading…', cards = 3 }: { label?: string; cards?: number }) {
  return (
    <div className="grid grid-auto" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: cards }, (_, index) => <SkeletonCard key={index} />)}
    </div>
  );
}

export type Trust = 'OFFICIAL' | 'VERIFIED' | 'COMMUNITY' | 'DEMO';

const trustCopy: Record<Trust, { label: string; className: string; title: string }> = {
  OFFICIAL: { label: 'Official JIIT', className: 'badge trust-official', title: 'Published by JIIT. Open the source to confirm the latest version.' },
  VERIFIED: { label: 'Verified', className: 'badge trust-verified', title: 'Checked by a JIIT Toppers moderator against a primary source.' },
  COMMUNITY: { label: 'Community', className: 'badge trust-community', title: 'Submitted by a student. Not an official university record.' },
  DEMO: { label: 'Illustrative', className: 'badge', title: 'Example data for demonstration only.' },
};

export function TrustBadge({ trust }: { trust: Trust }) {
  const copy = trustCopy[trust];
  return <span className={`${copy.className} badge-dot`} title={copy.title}>{copy.label}</span>;
}

export function SourceLine({ label, href, checkedAt }: { label: string; href?: string | null; checkedAt?: string | Date | null }) {
  const checked = checkedAt ? new Date(checkedAt) : null;
  return (
    <span className="source-line">
      <span>Source:</span>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: 4, display: 'inline-flex' }}>
          {label} <ExternalLink size={12} aria-hidden="true" />
        </a>
      ) : (
        <span>{label}</span>
      )}
      {checked && !Number.isNaN(checked.getTime()) && (
        <span className="dot-sep">checked {checked.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      )}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export function ProgressRing({ value, size = 96, stroke = 9, label, children }: { value: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gradientId = `ring-${label.replace(/[^a-z0-9]/gi, '').toLowerCase()}`;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${clamped.toFixed(0)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1f4482" />
            <stop offset="100%" stopColor="#e9b320" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="ring-label">{children}</span>
    </div>
  );
}

export function initials(name: string | null | undefined, fallback = 'JT') {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Avatar({ name, size }: { name: string | null | undefined; size?: 'sm' | 'lg' }) {
  return <span className={`avatar${size ? ` avatar-${size}` : ''}`} aria-hidden="true">{initials(name)}</span>;
}

export function formatDate(value: string | Date | null | undefined, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', options);
}

export function timeAgo(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

/** Hostname for a source link label, e.g. "jiit.ac.in". */
export function hostOf(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}
