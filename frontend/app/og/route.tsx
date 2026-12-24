import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        padding: 88,
        color: 'white',
        backgroundImage: 'linear-gradient(120deg, #090c33, #26184c)',
      }}
    >
      <div style={{ color: '#44f3ee', fontSize: 30, letterSpacing: 8 }}>
        PORTFOLIO
      </div>
      <div style={{ fontSize: 128, marginTop: 32 }}>Junpei Oue</div>
      <div style={{ fontSize: 44, color: '#d8d6ff' }}>
        Creative Developer / 3D Artist
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
