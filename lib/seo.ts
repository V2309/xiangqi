export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ];

  for (const raw of candidates) {
    if (!raw || raw === 'MY_APP_URL') continue;
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
  }

  return 'https://cotuongvn-online.vercel.app/';
}

export const SITE_NAME = 'Kỳ Đài Cờ Tướng';
export const SITE_TITLE = 'Kỳ Đài Cờ Tướng Chơi Cờ Tướng Online & Đấu Với Máy AI Miễn Phí';
export const SITE_DESCRIPTION =
  'Chơi Cờ Tướng Online (Xiangqi) miễn phí ngay trên trình duyệt không cần đăng nhập: tạo phòng gửi mã/link mời bạn bè, ghép trận nhanh có đồng hồ đếm ngược, hoặc đấu với Máy AI 3 cấp độ.';
