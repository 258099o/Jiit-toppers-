import { useId } from 'react';

/** Official JIIT Toppers crimson-and-gold shield crest (matches /brand-crest.svg). */
export function BrandCrest({ className, size }: { className?: string; size?: number }) {
  const rawId = useId().replace(/:/g, '');
  const fieldId = `jt-field-${rawId}`;
  const rimId = `jt-rim-${rawId}`;

  return (
    <svg
      viewBox="0 0 100 112"
      fill="none"
      aria-hidden="true"
      className={className}
      width={size}
      height={size ? Math.round(size * 1.12) : undefined}
    >
      <defs>
        <linearGradient id={fieldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b33244" />
          <stop offset="100%" stopColor="#5a111b" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7d76a" />
          <stop offset="100%" stopColor="#c99512" />
        </linearGradient>
      </defs>
      <path d="M4 3 H96 V50 C96 78 74 96 50 109 C26 96 4 78 4 50 Z" fill={`url(#${rimId})`} />
      <path d="M12 11 H88 V50 C88 72 71 87 50 98 C29 87 12 72 12 50 Z" fill={`url(#${fieldId})`} />
      <path
        d="M17 16 H83 V50 C83 69 68 82 50 92 C32 82 17 69 17 50 Z"
        stroke="#f4c84a"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path
        d="M24 32 H46 V60 C46 69 40 72 34 72 C28 72 23 68 22 62 L30 60 C31 63 32 64 34 64 C36 64 37 63 37 60 V40 H24 Z"
        fill="#f7d76a"
      />
      <path d="M52 32 H78 V40 H69.5 V72 H60.5 V40 H52 Z" fill="#f7d76a" />
    </svg>
  );
}
