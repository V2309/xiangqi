import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#2a0e07',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '146px',
            height: '146px',
            borderRadius: '9999px',
            background: '#f5e2ba',
            border: '10px solid #b3261b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#b3261b',
            fontSize: '82px',
            fontWeight: 700,
            fontFamily: 'serif',
          }}
        >
          帥
        </div>
      </div>
    ),
    size
  );
}
