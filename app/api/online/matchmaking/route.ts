import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAdminDb, isFirebaseAdminConfigured } from '@/lib/online/firebase-admin';
import {
  createWaitingRoom,
  sanitizePlayerName,
  sanitizeTimeControl,
} from '@/lib/online/server-helpers';
import { OnlineRoomState, Side } from '@/lib/xiangqi/types';

interface QueueEntry {
  playerId: string;
  name: string;
  roomCode: string;
  enqueuedAt: number;
}

const STALE_QUEUE_MS = 90_000;

export async function POST(req: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ error: 'FIREBASE_NOT_CONFIGURED' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const playerToken = typeof body?.playerToken === 'string' ? body.playerToken.trim() : '';
    const playerName = sanitizePlayerName(body?.playerName);
    const timeControlSec = sanitizeTimeControl(body?.timeControlSec);

    if (!playerId || !playerToken) {
      return NextResponse.json({ error: 'INVALID_PLAYER' }, { status: 400 });
    }

    const db = getFirebaseAdminDb();
    const queueRef = db.ref(`matchmaking/${timeControlSec}/waitingPlayer`);
    const now = Date.now();

    // Step 1: Try to claim an existing waiting opponent atomically
    let claimedEntry: QueueEntry | null = null;
    let alreadyWaitingRoom: string | null = null;

    await queueRef.transaction((current: QueueEntry | null) => {
      claimedEntry = null;
      alreadyWaitingRoom = null;

      if (current === null) return null;

      // Stale entry cleanup
      if (now - current.enqueuedAt > STALE_QUEUE_MS) {
        return null;
      }

      // Same player polling again
      if (current.playerId === playerId) {
        alreadyWaitingRoom = current.roomCode;
        current.enqueuedAt = now;
        return current;
      }

      // Match found! Claim and clear queue slot
      claimedEntry = current;
      return null;
    });

    if (alreadyWaitingRoom) {
      return NextResponse.json({ matched: false, roomCode: alreadyWaitingRoom });
    }

    if (claimedEntry) {
      const targetCode = (claimedEntry as QueueEntry).roomCode;
      const roomRef = db.ref(`rooms/${targetCode}`);
      let joinedSide: Side | null = null;

      const joinTx = await roomRef.transaction((room: OnlineRoomState | null) => {
        joinedSide = null;
        if (room === null) return null;
        if (room.status !== 'waiting') return;
        const openSide: Side | null = !room.players?.red
          ? 'red'
          : !room.players?.black
          ? 'black'
          : null;
        if (!openSide) return;

        joinedSide = openSide;
        room.players = {
          ...(room.players ?? {}),
          [openSide]: { id: playerId, name: playerName, joinedAt: now },
        };
        room.presence = {
          ...(room.presence ?? {}),
          [openSide]: { online: true, lastSeen: now },
        };
        room.status = 'playing';
        room.startedAt = now;
        room.lastMoveAt = now;
        return room;
      });

      if (joinTx.committed && joinedSide) {
        await db.ref(`roomSecrets/${targetCode}/${joinedSide}`).set(playerToken);
        return NextResponse.json({ matched: true, roomCode: targetCode, side: joinedSide });
      }
      // If the claimed room vanished/filled concurrently, fall through to create a fresh room
    }

    // Step 2: Create a waiting room and place ourselves in the queue
    const { code, side } = await createWaitingRoom(db, {
      playerId,
      playerToken,
      playerName,
      preferredSide: 'random',
      timeControlSec,
    });

    const myEntry: QueueEntry = {
      playerId,
      name: playerName,
      roomCode: code,
      enqueuedAt: now,
    };

    await queueRef.set(myEntry);

    return NextResponse.json({ matched: false, roomCode: code, side });
  } catch (err) {
    console.error('[POST /api/online/matchmaking]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = await req.json();
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const timeControlSec = sanitizeTimeControl(body?.timeControlSec);

    if (!playerId) {
      return NextResponse.json({ ok: true });
    }

    const db = getFirebaseAdminDb();
    const queueRef = db.ref(`matchmaking/${timeControlSec}/waitingPlayer`);

    await queueRef.transaction((current: QueueEntry | null) => {
      if (current && current.playerId === playerId) {
        return null;
      }
      return current;
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/online/matchmaking]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
