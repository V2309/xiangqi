import XiangqiGame from '@/components/XiangqiGame';

export default async function OnlineRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <XiangqiGame initialOnlineRoomCode={code.toUpperCase()} />;
}
