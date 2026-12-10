import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };

/** Shared social card: ivory paper, ink type, one burnt-orange rule. Text only, no invented imagery. */
export function ogCard({ kicker, title, line, foot }: { kicker: string; title: string; line: string; foot: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#f2f1ed',
          color: '#1c2220',
          padding: '72px 80px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 28, color: '#555e58' }}>
          <div style={{ width: 56, height: 3, background: '#a84128' }} />
          {kicker}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: title.length > 18 ? 96 : 128, lineHeight: 1, letterSpacing: -3 }}>{title}</div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 34, lineHeight: 1.3, maxWidth: 1000, color: '#1c2220' }}>{line}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: '#555e58', borderTop: '1px solid #bfc1b7', paddingTop: 20 }}>
          <span>Manan Garg · robotics and autonomy software</span>
          <span>{foot}</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
