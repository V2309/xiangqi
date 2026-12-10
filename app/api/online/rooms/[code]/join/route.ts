import { NextRequest, NextResponse } from 'next/server';
import {
  getFirebaseAdminDb,
  isFirebaseAdminConfigured,
  normalizeRoomCode,
} from '@/lib/online/firebase-admin';
import { cachePlayerAuth, findPlayerSide, sanitizePlayerName } from '@/lib/online/server-helpers';
import { OnlineRoomState, Side } from '@/lib/xiangqi/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ error: 'FIREBASE_NOT_CONFIGURED' }, { status: 503 });
  }

  try {
    const { code: rawCode } = await context.params;
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      return NextResponse.json({ error: 'INVALID_ROOM_CODE' }, { status: 400 });
    }

    const body = await req.json();
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const playerToken = typeof body?.playerToken === 'string' ? body.playerToken.trim() : '';
    const playerName = sanitizePlayerName(body?.playerName);

    if (!playerId || !playerToken) {
      return NextResponse.json({ error: 'INVALID_PLAYER' }, { status: 400 });
    }

    const db = getFirebaseAdminDb();
    const roomRef = db.ref(`rooms/${code}`);

    const preSnap = await roomRef.get();
    if (!preSnap.exists()) {
      return NextResponse.json({ error: 'ROOM_NOT_FOUND' }, { status: 404 });
    }

    let assignedSide: Side | null = null;
    let isNewJoin = false;
    let failureCode: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | null = null;

    const txResult = await roomRef.transaction((current: OnlineRoomState | null) => {
      // Reset per-attempt state because Firebase RTDB invokes transaction with null first, then retries with server data
      assignedSide = null;
      isNewJoin = false;
      failureCode = null;

      if (current === null) {
        return null;
      }

      const existingSide = findPlayerSide(current, playerId);
      if (existingSide) {
        assignedSide = existingSide;
        isNewJoin = false;
        // Update display name if changed
        if (current.players[existingSide]) {
          current.players[existingSide]!.name = playerName;
        }
        return current;
      }

      if (current.status !== 'waiting') {
        failureCode = 'ROOM_FULL';
        return; // abort
      }

      const openSide: Side | null = !current.players?.red
        ? 'red'
        : !current.players?.black
        ? 'black'
        : null;

      if (!openSide) {
        failureCode = 'ROOM_FULL';
        return; // abort
      }

      const now = Date.now();
      assignedSide = openSide;
      isNewJoin = true;

      current.players = {
        ...(current.players ?? {}),
        [openSide]: { id: playerId, name: playerName, joinedAt: now },
      };
      current.presence = {
        ...(current.presence ?? {}),
        [openSide]: { online: true, lastSeen: now },
      };
      current.status = 'playing';
      current.startedAt = now;
      current.lastMoveAt = now;

      return current;
    });

    if (!txResult.snapshot.exists()) {
      return NextResponse.json({ error: 'ROOM_NOT_FOUND' }, { status: 404 });
    }
    if (failureCode === 'ROOM_FULL') {
      return NextResponse.json({ error: 'ROOM_FULL' }, { status: 409 });
    }
    if (!txResult.committed || !assignedSide) {
      return NextResponse.json({ error: 'JOIN_FAILED' }, { status: 409 });
    }

    if (isNewJoin) {
      await db.ref(`roomSecrets/${code}/${assignedSide}`).set(playerToken);
      cachePlayerAuth(code, playerId, assignedSide, playerToken);
    }

    return NextResponse.json({
      code,
      side: assignedSide,
      reconnected: !isNewJoin,
    });
  } catch (err) {
    console.error('[POST /api/online/rooms/[code]/join]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
