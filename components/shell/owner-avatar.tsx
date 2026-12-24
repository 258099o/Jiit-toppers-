/**
 * Illustrated, lightly animated portrait of the builder, drawn by hand as SVG
 * (no photo is shipped). The motion lives in globals.css under `.owner-avatar`
 * and switches off for people who ask for reduced motion.
 */
export function OwnerAvatar({ size = 96, label }: { size?: number; label: string }) {
  return (
    <svg
      className="owner-avatar"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id="oa-frame"><circle cx="60" cy="60" r="56" /></clipPath>
        <clipPath id="oa-lenses">
          <rect x="41" y="49" width="16" height="12" rx="3" />
          <rect x="63" y="49" width="16" height="12" rx="3" />
        </clipPath>
        <radialGradient id="oa-bg" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#2a4680" />
          <stop offset="100%" stopColor="#14223f" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill="url(#oa-bg)" />
      <g clipPath="url(#oa-frame)">
        <g className="oa-figure">
          {/* Blazer, shirt and neck */}
          <path d="M12 122 C15 101 33 92 50 89 L70 89 C87 92 105 101 108 122 Z" fill="#1c2540" />
          <path d="M50 89 L60 107 L70 89 Z" fill="#f4f1ea" />
          <rect x="52.5" y="72" width="15" height="20" rx="6" fill="#9a6446" />
          <path d="M52 88 L56 99 L60 92 Z M68 88 L64 99 L60 92 Z" fill="#ffffff" stroke="#d8d2c6" strokeWidth="0.6" />
          <path d="M50 90 L57 113 M70 90 L63 113" stroke="#111a30" strokeWidth="1.6" fill="none" />

          <g className="oa-head">
            {/* Back of the curls */}
            <g fill="#15100d">
              <ellipse cx="60" cy="37" rx="27" ry="17" />
              <circle cx="35" cy="45" r="6.5" /><circle cx="34" cy="37" r="7" />
              <circle cx="38" cy="28" r="8" /><circle cx="47" cy="21" r="8" />
              <circle cx="59" cy="17.5" r="9" /><circle cx="71" cy="20" r="8" />
              <circle cx="81" cy="27" r="8" /><circle cx="86" cy="37" r="7" />
              <circle cx="85" cy="45" r="6.5" />
            </g>

            {/* Ears and face */}
            <ellipse cx="39.5" cy="58" rx="4.5" ry="6" fill="#a86d4c" />
            <ellipse cx="80.5" cy="58" rx="4.5" ry="6" fill="#a86d4c" />
            <ellipse cx="60" cy="57" rx="21" ry="25" fill="#b47a56" />
            <ellipse cx="60" cy="78" rx="10" ry="4.2" fill="#3a2a20" opacity="0.08" />

            {/* Front curls over the forehead */}
            <g fill="#15100d">
              <circle cx="43" cy="37" r="6.5" /><circle cx="51" cy="33.5" r="7" />
              <circle cx="60" cy="32" r="7.5" /><circle cx="69" cy="33.5" r="7" />
              <circle cx="77" cy="37" r="6.5" /><circle cx="39.5" cy="44" r="4.5" />
              <circle cx="80.5" cy="44" r="4.5" />
            </g>
            <path d="M44 24 Q50 19 56 21 M63 19 Q69 18 74 22 M48 32 Q53 29 57 31 M64 31 Q68 29 72 32" stroke="#3a2b22" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />

            {/* Brows, eyes, nose, mouth */}
            <path d="M42.5 46.5 Q49 43.5 55.5 46" stroke="#15100d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M64.5 46 Q71 43.5 77.5 46.5" stroke="#15100d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <g className="oa-eyes" fill="#1a1410">
              <circle cx="49" cy="55.5" r="2.2" />
              <circle cx="71" cy="55.5" r="2.2" />
              <circle cx="49.8" cy="54.7" r="0.7" fill="#ffffff" />
              <circle cx="71.8" cy="54.7" r="0.7" fill="#ffffff" />
            </g>
            <path d="M60 58.5 Q58 64 59.5 66 Q61.5 66.6 63 65.3" stroke="#8a5638" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <path d="M53 70 Q60 67.4 67 70 Q60 69.2 53 70 Z" fill="#2a1d16" opacity="0.55" />
            <path d="M55 72.6 Q60 75.8 65 72.6" stroke="#6b3a2a" strokeWidth="1.6" strokeLinecap="round" fill="none" />

            {/* Glasses, with a glint that sweeps across the lenses */}
            <g fill="rgba(255,255,255,0.1)" stroke="#0b0b0b" strokeWidth="2.8">
              <rect x="41" y="49" width="16" height="12" rx="3" />
              <rect x="63" y="49" width="16" height="12" rx="3" />
            </g>
            <path d="M57 54 Q60 52 63 54 M41 53 L37 54 M79 53 L83 54" stroke="#0b0b0b" strokeWidth="2.2" fill="none" />
            <g clipPath="url(#oa-lenses)">
              <polygon className="oa-glint" points="24,66 29,66 37,44 32,44" fill="#ffffff" opacity="0.55" />
            </g>
          </g>
        </g>
      </g>
      <circle cx="60" cy="60" r="57" fill="none" stroke="var(--honey-500)" strokeWidth="2.5" />
    </svg>
  );
}
