import { ImageResponse } from 'next/og';

export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

/** MG monogram: ink M, burnt-orange G on ivory. */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1efe7', fontSize: 34, letterSpacing: -2, fontFamily: 'serif' }}>
        <span style={{ color: '#1c2220' }}>M</span>
        <span style={{ color: '#a84128' }}>G</span>
      </div>
    ),
    size,
  );
}
