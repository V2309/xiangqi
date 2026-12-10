import { NextRequest, NextResponse } from 'next/server';
import {
  getFirebaseAdminDb,
  isFirebaseAdminConfigured,
  normalizeRoomCode,
} from '@/lib/online/firebase-admin';
import {
  allocateUniqueRoomCode,
  authenticateRoomPlayer,
  cachePlayerAuth,
  deleteRoom,
} from '@/lib/online/server-helpers';
import { oppositeSide } from '@/lib/xiangqi/engine';
import { normalizeMoves } from '@/lib/xiangqi/online-replay';
import { OnlineRoomState, Side } from '@/lib/xiangqi/types';

type ActionType =
  | 'resign'
  | 'claim_timeout'
  | 'claim_abandon'
  | 'leave_room'
  | 'offer_draw'
  | 'accept_draw'
  | 'decline_draw'
  | 'request_undo'
  | 'accept_undo'
  | 'decline_undo'
  | 'request_rematch'
  | 'accept_rematch'
  | 'decline_rematch';

const ABANDON_GRACE_MS = 40_000;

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
    const body = await req.json();

    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const playerToken = typeof body?.playerToken === 'string' ? body.playerToken.trim() : '';
    const action = body?.action as ActionType;

    if (!code || !playerId || !playerToken || !action) {
      return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
    }

    const db = getFirebaseAdminDb();
    const roomRef = db.ref(`rooms/${code}`);

    const auth = await authenticateRoomPlayer(db, code, playerId, playerToken);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const side = auth.side;

    // Immediate room deletion when leaving a waiting room or a finished room whose opponent is already gone
    if (action === 'leave_room') {
      const snap = await roomRef.get();
      if (!snap.exists()) {
        return NextResponse.json({ ok: true, deleted: true });
      }
      const currentRoom = snap.val() as OnlineRoomState;
      const oppSide = oppositeSide(side);
      const oppOnline = Boolean(currentRoom.presence?.[oppSide]?.online);

      if (currentRoom.status === 'waiting') {
        await deleteRoom(db, code);
        return NextResponse.json({ ok: true, deleted: true });
      }
      if (currentRoom.status === 'finished' && !oppOnline) {
        await deleteRoom(db, code);
        return NextResponse.json({ ok: true, deleted: true });
      }
      // Mark self offline immediately
      await db.ref(`rooms/${code}/presence/${side}`).set({
        online: false,
        lastSeen: Date.now(),
      });
      return NextResponse.json({ ok: true, deleted: false });
    }

    // Special flow for accept_rematch: pre-allocate next room code and swap sides
    if (action === 'accept_rematch') {
      const [preSnap, secretsSnap] = await Promise.all([
        roomRef.get(),
        db.ref(`roomSecrets/${code}`).get(),
      ]);
      if (!preSnap.exists()) {
        return NextResponse.json({ error: 'ROOM_NOT_FOUND' }, { status: 404 });
      }
      const preRoom = preSnap.val() as OnlineRoomState;
      if (
        preRoom.status !== 'finished' ||
        preRoom.pendingAction?.type !== 'rematch' ||
        preRoom.pendingAction.fromSide === side
      ) {
        return NextResponse.json({ error: 'NO_PENDING_REMATCH' }, { status: 409 });
      }
      if (preRoom.nextRoomCode) {
        return NextResponse.json({ ok: true, nextRoomCode: preRoom.nextRoomCode });
      }

      const redPlayer = preRoom.players?.red;
      const blackPlayer = preRoom.players?.black;
      if (!redPlayer || !blackPlayer) {
        return NextResponse.json({ error: 'MISSING_PLAYERS' }, { status: 409 });
      }

      const secrets = (secretsSnap.val() ?? {}) as Partial<Record<Side, string>>;
      const redToken = secrets.red ?? '';
      const blackToken = secrets.black ?? '';

      const nextCode = await allocateUniqueRoomCode(db);
      const now = Date.now();
      const initialMs = preRoom.timeControlSec * 1000;

      // Swap colors: previous black becomes red, previous red becomes black
      const nextRoom: OnlineRoomState = {
        code: nextCode,
        status: 'playing',
        timeControlSec: preRoom.timeControlSec,
        createdAt: now,
        startedAt: now,
        lastMoveAt: now,
        turn: 'red',
        players: {
          red: { id: blackPlayer.id, name: blackPlayer.name, joinedAt: now },
          black: { id: redPlayer.id, name: redPlayer.name, joinedAt: now },
        },
        presence: {
          red: { online: true, lastSeen: now },
          black: { online: true, lastSeen: now },
        },
        clockMs: { red: initialMs, black: initialMs },
        moves: [],
        pendingAction: null,
        result: null,
        nextRoomCode: null,
      };

      await Promise.all([
        db.ref(`rooms/${nextCode}`).set(nextRoom),
        db.ref(`roomSecrets/${nextCode}/red`).set(blackToken),
        db.ref(`roomSecrets/${nextCode}/black`).set(redToken),
        roomRef.update({ nextRoomCode: nextCode, pendingAction: null }),
      ]);

      cachePlayerAuth(nextCode, blackPlayer.id, 'red', blackToken);
      cachePlayerAuth(nextCode, redPlayer.id, 'black', redToken);

      return NextResponse.json({ ok: true, nextRoomCode: nextCode });
    }

    let rejectStatus: number | null = null;
    let rejectError: string | null = null;

    await roomRef.transaction((current: OnlineRoomState | null) => {
      rejectStatus = null;
      rejectError = null;

      if (current === null) {
        return null;
      }

      const now = Date.now();

      switch (action) {
        case 'resign': {
          if (current.status !== 'playing') {
            rejectStatus = 409;
            rejectError = 'GAME_NOT_ACTIVE';
            return;
          }
          const activeTurn = current.turn;
          const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
          const elapsed = Math.max(0, now - lastMoveAt);
          current.clockMs = {
            ...current.clockMs,
            [activeTurn]: Math.max(0, (current.clockMs?.[activeTurn] ?? 0) - elapsed),
          };
          current.status = 'finished';
          current.finishedAt = now;
          current.pendingAction = null;
          current.result = {
            winner: oppositeSide(side),
            reason: 'RESIGNATION',
            resignedBy: side,
          };
          return current;
        }

        case 'claim_abandon': {
          if (current.status !== 'playing') {
            return current;
          }
          const oppSide = oppositeSide(side);
          const oppPresence = current.presence?.[oppSide];
          const oppOffline = !oppPresence || oppPresence.online === false;
          const lastSeen = typeof oppPresence?.lastSeen === 'number' ? oppPresence.lastSeen : 0;
          if (!oppOffline || now - lastSeen < ABANDON_GRACE_MS) {
            rejectStatus = 409;
            rejectError = 'OPPONENT_STILL_IN_GRACE_PERIOD';
            return;
          }
          const activeTurn = current.turn;
          const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
          const elapsed = Math.max(0, now - lastMoveAt);
          current.clockMs = {
            ...current.clockMs,
            [activeTurn]: Math.max(0, (current.clockMs?.[activeTurn] ?? 0) - elapsed),
          };
          current.status = 'finished';
          current.finishedAt = now;
          current.pendingAction = null;
          current.result = {
            winner: side,
            reason: 'ABANDONED',
          };
          return current;
        }

        case 'claim_timeout': {
          if (current.status !== 'playing') {
            return current;
          }
          const activeTurn: Side = current.turn;
          const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
          const elapsed = Math.max(0, now - lastMoveAt);
          const remaining = (current.clockMs?.[activeTurn] ?? 0) - elapsed;
          if (remaining > 0) {
            rejectStatus = 409;
            rejectError = 'NOT_TIMED_OUT_YET';
            return;
          }
          current.clockMs = {
            ...current.clockMs,
            [activeTurn]: 0,
          };
          current.status = 'finished';
          current.finishedAt = now;
          current.pendingAction = null;
          current.result = {
            winner: oppositeSide(activeTurn),
            reason: 'TIMEOUT',
          };
          return current;
        }

        case 'offer_draw': {
          if (current.status !== 'playing') {
            rejectStatus = 409;
            rejectError = 'GAME_NOT_ACTIVE';
            return;
          }
          current.pendingAction = { type: 'draw', fromSide: side, createdAt: now };
          return current;
        }

        case 'accept_draw': {
          if (
            current.status !== 'playing' ||
            current.pendingAction?.type !== 'draw' ||
            current.pendingAction.fromSide === side
          ) {
            rejectStatus = 409;
            rejectError = 'NO_PENDING_DRAW';
            return;
          }
          const activeTurn = current.turn;
          const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
          const elapsed = Math.max(0, now - lastMoveAt);
          current.clockMs = {
            ...current.clockMs,
            [activeTurn]: Math.max(0, (current.clockMs?.[activeTurn] ?? 0) - elapsed),
          };
          current.status = 'finished';
          current.finishedAt = now;
          current.pendingAction = null;
          current.result = {
            winner: 'draw',
            reason: 'DRAW_AGREED',
          };
          return current;
        }

        case 'decline_draw':
        case 'decline_undo':
        case 'decline_rematch': {
          current.pendingAction = null;
          return current;
        }

        case 'request_undo': {
          const moves = normalizeMoves(current.moves);
          const minMovesRequired = side === 'red' ? 1 : 2;
          if (current.status !== 'playing' || moves.length < minMovesRequired) {
            rejectStatus = 409;
            rejectError = 'CANNOT_UNDO';
            return;
          }
          current.pendingAction = { type: 'undo', fromSide: side, createdAt: now };
          return current;
        }

        case 'accept_undo': {
          if (
            current.status !== 'playing' ||
            current.pendingAction?.type !== 'undo' ||
            current.pendingAction.fromSide === side
          ) {
            rejectStatus = 409;
            rejectError = 'NO_PENDING_UNDO';
            return;
          }
          const requester = current.pendingAction.fromSide;
          const moves = normalizeMoves(current.moves);
          if (moves.length === 0) {
            current.pendingAction = null;
            return current;
          }

          // Pop back to requester's turn: 1 move if opponent is currently to move, 2 moves if requester is currently to move
          const stepsBack = current.turn === requester && moves.length >= 2 ? 2 : 1;
          const nextMoves = moves.slice(0, Math.max(0, moves.length - stepsBack));

          // Update active clock up to now so time isn't lost/gained abruptly
          const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
          const elapsed = Math.max(0, now - lastMoveAt);
          const activeTurn = current.turn;
          current.clockMs = {
            ...current.clockMs,
            [activeTurn]: Math.max(1000, (current.clockMs?.[activeTurn] ?? 0) - elapsed),
          };
          current.moves = nextMoves;
          current.turn = nextMoves.length % 2 === 0 ? 'red' : 'black';
          current.lastMoveAt = now;
          current.pendingAction = null;
          return current;
        }

        case 'request_rematch': {
          if (current.status !== 'finished') {
            rejectStatus = 409;
            rejectError = 'GAME_NOT_FINISHED';
            return;
          }
          current.pendingAction = { type: 'rematch', fromSide: side, createdAt: now };
          return current;
        }

        default: {
          rejectStatus = 400;
          rejectError = 'UNKNOWN_ACTION';
          return;
        }
      }
    });

    if (rejectStatus && rejectError) {
      return NextResponse.json({ error: rejectError }, { status: rejectStatus });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[POST /api/online/rooms/[code]/action]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
