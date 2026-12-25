import { ImageResponse } from 'next/og';

export const alt = 'JIIT Toppers — Student workspace for JIIT Noida';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Branded 1200x630 Open Graph preview image rendered in the Keep
 * aged-vellum, crimson, and brass-gold palette.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'linear-gradient(135deg, #24211e 0%, #3a141b 55%, #191614 100%)',
          color: '#faf4e4',
          border: '10px solid #d39a17',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div
            style={{
              width: 84,
              height: 94,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(180deg, #9b2a39, #5a111b)',
              border: '4px solid #d39a17',
              borderRadius: 16,
              color: '#f7d76a',
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            JT
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 22, color: '#f7d76a', fontWeight: 700, letterSpacing: 2 }}>
              JIIT NOIDA · SECTOR 62 &amp; SECTOR 128
            </span>
            <span style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.05, color: '#fffbf1' }}>
              JIIT Toppers
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <p style={{ margin: 0, fontSize: 34, lineHeight: 1.3, color: '#efe3c7', maxWidth: 960 }}>
            Attendance, timetable, mess menu, exams, Study Vault, placements and hackathons in one place.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {['Attendance & 75% Planner', 'Timetable & Free Rooms', 'Batch Placements', 'Hackathons Sync'].map(pill => (
              <span
                key={pill}
                style={{
                  padding: '10px 20px',
                  borderRadius: 999,
                  background: 'rgba(247, 215, 106, 0.14)',
                  border: '2px solid #d39a17',
                  color: '#f7d76a',
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                {pill}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, color: '#cbbd9f' }}>
          <span>jiit-toppers.vercel.app</span>
          <span>Free · Student-built · Web &amp; Android</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
