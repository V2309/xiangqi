import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '9999px',
          background: '#f5e2ba',
          border: '3px solid #b3261b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#b3261b',
          fontSize: '18px',
          fontWeight: 700,
          fontFamily: 'serif',
        }}
      >
        帥
      </div>
    ),
    size
  );
}
