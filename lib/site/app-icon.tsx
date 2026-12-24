import { ImageResponse } from 'next/og';

/**
 * The JT mark drawn at any size: honey tile, deep-navy letters, as in the
 * header. \`safe\` adds the padding Android needs for maskable icons.
 */
export function appIcon(size: number, { safe = false, rounded = true }: { safe?: boolean; rounded?: boolean } = {}) {
  const inner = safe ? size * 0.62 : size;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: safe ? '#0f1828' : 'transparent' }}>
        <div
          style={{
            width: inner,
            height: inner,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: rounded ? inner * 0.22 : 0,
            background: 'linear-gradient(145deg, #f4c84a 0%, #e9b320 55%, #c99512 100%)',
            color: '#1b2f5b',
            fontSize: inner * 0.46,
            fontWeight: 800,
            letterSpacing: -inner * 0.02,
            fontFamily: 'serif',
          }}
        >
          JT
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
