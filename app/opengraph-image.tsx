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
          background: 'linear-gradient(135deg, #172a4e 0%, #1f4482 52%, #172a4e 100%)',
          color: '#faf4e4',
          border: '10px solid #e9b320',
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
              background: 'linear-gradient(180deg, #f7d466 0%, #e9b320 100%)',
              border: '4px solid #fffbf1',
              borderRadius: 16,
              color: '#172a4e',
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            JT
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 22, color: '#f7d466', fontWeight: 700, letterSpacing: 2 }}>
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
                  background: 'rgba(247, 212, 102, 0.16)',
                  border: '2px solid #e9b320',
                  color: '#f7d466',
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
