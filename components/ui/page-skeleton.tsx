import './page-skeleton.css';
import type { CSSProperties, ReactNode } from 'react';
import { PageHeader, Skeleton } from './display';

/**
 * Outlines for `loading.tsx` files. The heading is the page's own, and every
 * block below it reserves the height of the real one on phones and on wide
 * screens, so nothing moves when the content arrives.
 */
export function PageSkeleton({ name, title, lead, eyebrow, trail, action, children }: {
  /** Read out by screen readers: "Loading Study Vault…". */
  name: string;
  /** Leave out on pages without a heading. */
  title?: string;
  /** Sample text of about the real length; drawn as a grey bar. */
  lead?: string;
  eyebrow?: string;
  trail?: string[];
  action?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="container stack stack-lg page-ghost" role="status">
      <span className="sr-only">Loading {name}…</span>
      {title && (
        <div aria-hidden="true">
          <PageHeader
            title={title}
            eyebrow={eyebrow}
            trail={trail?.map(label => ({ label }))}
            lead={lead && <span className="ghost-text">{lead}</span>}
            actions={action && <span className="skeleton ghost-button" />}
          />
        </div>
      )}
      {children}
    </div>
  );
}

/** The tab bar with its real labels; the first one is drawn as chosen. */
export function TabsSkeleton({ labels, children }: { labels: string[]; children: ReactNode }) {
  return (
    <div className="stack stack-lg" aria-hidden="true">
      <div className="tabs-scroll">
        <div className="tabs">
          {labels.map((label, index) => (
            <span key={label} className="tab">
              {index === 0 && <span className="tab-indicator" />}
              <Skeleton width={15} height={15} />
              <span>{label}</span>
            </span>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

/** One card, at least `phone` px tall, or `wide` px beside a mouse. */
export function PanelSkeleton({ phone, wide, lines = 3, className = '', children }: { phone: number; wide?: number; lines?: number; className?: string; children?: ReactNode }) {
  const size = { '--ghost-phone': `${phone}px`, '--ghost-wide': `${wide ?? phone}px` } as CSSProperties;
  return (
    <div className={`card stack ghost-panel ${className}`} style={size} aria-hidden="true">
      {children ?? <>
        <Skeleton height={22} width="38%" />
        {Array.from({ length: lines }, (_, index) => <Skeleton key={index} height={14} width={`${92 - (index % 4) * 14}%`} />)}
      </>}
    </div>
  );
}
