import type { Metadata } from 'next';
import XiangqiGame from '@/components/XiangqiGame';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const upper = code.toUpperCase();
  const title = `Lời mời đấu Cờ Tướng Online — Phòng ${upper}`;
  const description = `Bạn được mời vào ván Cờ Tướng Online (Mã phòng: ${upper}). Bấm để vào bàn cờ và chơi ngay không cần đăng nhập!`;

  return {
    title,
    description,
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function OnlineRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <XiangqiGame initialOnlineRoomCode={code.toUpperCase()} />;
}
