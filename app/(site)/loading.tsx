import { Skeleton, SkeletonCard } from '@/components/ui/display';

/** Route transition loader: animated stone keep with rising portcullis, banners & JT crest. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="keep-loader" aria-hidden="true">
        <svg className="keep-loader-svg" viewBox="0 0 180 120" width={156} height={104} fill="none">
          <defs>
            <linearGradient id="keepGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f7d76a" />
              <stop offset="100%" stopColor="#c99512" />
            </linearGradient>
          </defs>
          {/* Twin flanking turrets */}
          <rect x="22" y="34" width="28" height="76" rx="4" className="keep-stone" strokeWidth="2" />
          <rect x="130" y="34" width="28" height="76" rx="4" className="keep-stone" strokeWidth="2" />
          {/* Main gatehouse */}
          <rect x="46" y="42" width="88" height="68" className="keep-stone-2" strokeWidth="2" />
          {/* Crenellations */}
          <path d="M22 34 V24 H31 V34 H41 V24 H50 V34 M130 34 V24 H139 V34 H149 V24 H158 V34" className="keep-stone" strokeWidth="2" />
          {/* Waving crimson banners */}
          <line x1="36" y1="24" x2="36" y2="6" className="keep-pole" />
          <path d="M36 7 H52 L48 13 L52 19 H36 Z" className="keep-banner" />
          <line x1="144" y1="24" x2="144" y2="6" className="keep-pole" />
          <path d="M144 7 H160 L156 13 L160 19 H144 Z" className="keep-banner keep-banner-r" />
          {/* Warm glowing doorway */}
          <path d="M68 110 V76 C68 62 78 54 90 54 C102 54 112 62 112 76 V110 Z" className="keep-glow" />
          {/* Rising portcullis grille */}
          <g className="keep-portcullis">
            <line x1="74" y1="62" x2="74" y2="110" />
            <line x1="84" y1="56" x2="84" y2="110" />
            <line x1="96" y1="56" x2="96" y2="110" />
            <line x1="106" y1="62" x2="106" y2="110" />
            <line x1="68" y1="78" x2="112" y2="78" />
            <line x1="68" y1="94" x2="112" y2="94" />
          </g>
          {/* Gateway arch & keystone JT emblem */}
          <path d="M68 110 V76 C68 62 78 54 90 54 C102 54 112 62 112 76 V110" className="keep-arch" />
          <g transform="translate(79, 25) scale(0.22)">
            <path d="M4 3 H96 V50 C96 78 74 96 50 109 C26 96 4 78 4 50 Z" fill="url(#keepGold)" />
            <path d="M12 11 H88 V50 C88 72 71 87 50 98 C29 87 12 72 12 50 Z" fill="#8c1d2e" />
          </g>
          <line x1="14" y1="110" x2="166" y2="110" className="keep-ground" />
        </svg>
        <div className="keep-loader-copy">
          <span className="keep-loader-text">Opening section…</span>
          <span className="keep-loader-bar" />
        </div>
      </div>

      <div className="card stack stack-sm" aria-hidden="true">
        <Skeleton height={24} width="32%" />
        <Skeleton height={14} width="64%" />
      </div>

      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
