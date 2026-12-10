import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Kỳ Đài Cờ Tướng — Chơi Cờ Tướng Online & Đấu Với Máy AI Miễn Phí';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background:
            'radial-gradient(circle at 50% 40%, #4d190d 0%, #260b05 65%, #140502 100%)',
          border: '14px solid #c9993f',
          padding: '48px',
          color: '#f6e7c8',
          fontFamily: 'serif',
        }}
      >
        {/* Top badges */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '28px',
            marginBottom: '26px',
          }}
        >
          <div
            style={{
              width: '108px',
              height: '108px',
              borderRadius: '9999px',
              background: '#f5e2ba',
              border: '6px solid #b3261b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '58px',
              fontWeight: 700,
              color: '#b3261b',
              boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
            }}
          >
            帥
          </div>
          <div
            style={{
              fontSize: '92px',
              fontWeight: 700,
              color: '#f5cf76',
              letterSpacing: '0.12em',
            }}
          >
            象棋
          </div>
          <div
            style={{
              width: '108px',
              height: '108px',
              borderRadius: '9999px',
              background: '#f5e2ba',
              border: '6px solid #22160c',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '58px',
              fontWeight: 700,
              color: '#22160c',
              boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
            }}
          >
            將
          </div>
        </div>

        {/* Main Title */}
        <div
          style={{
            fontSize: '56px',
            fontWeight: 700,
            color: '#f5cf76',
            letterSpacing: '0.14em',
            textAlign: 'center',
          }}
        >
          KỲ ĐÀI CỜ TƯỚNG
        </div>

        {/* Subtitle */}
        <div
          style={{
            marginTop: '18px',
            fontSize: '28px',
            color: '#f1dcb8',
            textAlign: 'center',
            fontFamily: 'sans-serif',
          }}
        >
          Đấu Online 2 Người · Ghép Trận Nhanh · Đấu Với Máy AI
        </div>

        {/* Feature pills */}
        <div
          style={{
            display: 'flex',
            gap: '16px',
            marginTop: '36px',
            fontFamily: 'sans-serif',
          }}
        >
          {['Chơi Ngay Miễn Phí', 'Không Cần Đăng Nhập', 'Gửi Link Mời Bạn Bè'].map(
            (label) => (
              <div
                key={label}
                style={{
                  padding: '12px 24px',
                  borderRadius: '9999px',
                  background: 'rgba(240, 194, 90, 0.16)',
                  border: '2px solid #f0c25a',
                  color: '#ffe39b',
                  fontSize: '21px',
                  fontWeight: 700,
                }}
              >
                {label}
              </div>
            )
          )}
        </div>
      </div>
    ),
    size
  );
}
