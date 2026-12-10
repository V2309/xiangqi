import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAdminDb, isFirebaseAdminConfigured } from '@/lib/online/firebase-admin';
import {
  createWaitingRoom,
  sanitizePlayerName,
  sanitizeTimeControl,
} from '@/lib/online/server-helpers';
import { PreferredSide } from '@/lib/xiangqi/types';

export async function POST(req: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: 'FIREBASE_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const playerToken = typeof body?.playerToken === 'string' ? body.playerToken.trim() : '';
    const playerName = sanitizePlayerName(body?.playerName);
    const timeControlSec = sanitizeTimeControl(body?.timeControlSec);
    const preferredSide = (body?.preferredSide ?? 'random') as PreferredSide;

    if (!playerId || !playerToken) {
      return NextResponse.json({ error: 'INVALID_PLAYER' }, { status: 400 });
    }

    const db = getFirebaseAdminDb();
    const { code, side } = await createWaitingRoom(db, {
      playerId,
      playerToken,
      playerName,
      preferredSide,
      timeControlSec,
    });

    return NextResponse.json({ code, side }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/online/rooms]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
