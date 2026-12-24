import { ImageResponse } from 'next/og';

/**
 * The JT crest drawn at any size: a crimson shield with a gold rim and bold gold
 * JT letters drawn as shapes, so they stay sharp even at 16px. The browser-tab icon keeps a clear background so
 * the shield sits on any tab colour. `backdrop` fills the square in deep navy
 * for icons that cannot be transparent (Apple home screen), and `safe` also
 * shrinks the shield into the area Android keeps for maskable icons.
 */
export function appIcon(
  size: number,
  { safe = false, backdrop = safe }: { safe?: boolean; backdrop?: boolean } = {},
) {
  const scale = safe ? 0.62 : backdrop ? 0.8 : 1;
  const height = size * scale;
  const width = height * (100 / 112);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: backdrop ? '#0f1828' : 'transparent',
        }}
      >
        <div style={{ width, height, display: 'flex' }}>
          <svg width={width} height={height} viewBox="0 0 100 112">
            <defs>
              <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#b33244" />
                <stop offset="100%" stopColor="#5a111b" />
              </linearGradient>
              <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f7d76a" />
                <stop offset="100%" stopColor="#c99512" />
              </linearGradient>
            </defs>
            <path d="M4 3 H96 V50 C96 78 74 96 50 109 C26 96 4 78 4 50 Z" fill="url(#rim)" />
            <path d="M12 11 H88 V50 C88 72 71 87 50 98 C29 87 12 72 12 50 Z" fill="url(#field)" />
            <path d="M24 32 H46 V60 C46 69 40 72 34 72 C28 72 23 68 22 62 L30 60 C31 63 32 64 34 64 C36 64 37 63 37 60 V40 H24 Z" fill="#f7d76a" />
            <path d="M52 32 H78 V40 H69.5 V72 H60.5 V40 H52 Z" fill="#f7d76a" />
            <path d="M17 16 H83 V50 C83 69 68 82 50 92 C32 82 17 69 17 50 Z" fill="none" stroke="#f4c84a" strokeOpacity="0.45" strokeWidth="1.5" />
          </svg>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
