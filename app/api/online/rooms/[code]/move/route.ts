import { NextRequest, NextResponse } from 'next/server';
import {
  getFirebaseAdminDb,
  isFirebaseAdminConfigured,
  normalizeRoomCode,
} from '@/lib/online/firebase-admin';
import { authenticateRoomPlayer } from '@/lib/online/server-helpers';
import {
  applyMove,
  evaluateGameStatus,
  getBoardHash,
  oppositeSide,
  validateMove,
} from '@/lib/xiangqi/engine';
import { normalizeMoves, replayOnlineMoves } from '@/lib/xiangqi/online-replay';
import { OnlineRoomState, Position } from '@/lib/xiangqi/types';

function isValidPosition(p: unknown): p is Position {
  if (!p || typeof p !== 'object') return false;
  const pos = p as { row?: unknown; col?: unknown };
  return (
    typeof pos.row === 'number' &&
    typeof pos.col === 'number' &&
    Number.isInteger(pos.row) &&
    Number.isInteger(pos.col) &&
    pos.row >= 0 &&
    pos.row < 10 &&
    pos.col >= 0 &&
    pos.col < 9
  );
}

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
    const from = body?.from;
    const to = body?.to;

    if (!code || !playerId || !playerToken || !isValidPosition(from) || !isValidPosition(to)) {
      return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
    }

    const db = getFirebaseAdminDb();
    const roomRef = db.ref(`rooms/${code}`);

    // Fast auth: 0ms cache hit on moves 2..N, or 1 parallel fetch on cache miss
    const auth = await authenticateRoomPlayer(db, code, playerId, playerToken);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const side = auth.side;

    let rejectError: { status: number; payload: Record<string, unknown> } | null = null;
    let timedOut = false;

    const tx = await roomRef.transaction((current: OnlineRoomState | null) => {
      rejectError = null;
      timedOut = false;

      if (current === null) {
        return null;
      }
      if (current.status !== 'playing') {
        rejectError = { status: 409, payload: { error: 'GAME_NOT_ACTIVE' } };
        return;
      }
      if (current.turn !== side) {
        rejectError = { status: 409, payload: { error: 'WRONG_TURN' } };
        return;
      }

      const now = Date.now();
      const lastMoveAt = current.lastMoveAt ?? current.startedAt ?? now;
      const elapsed = Math.max(0, now - lastMoveAt);
      const remaining = (current.clockMs?.[side] ?? 0) - elapsed;

      if (remaining <= 0) {
        timedOut = true;
        current.clockMs = {
          ...current.clockMs,
          [side]: 0,
        };
        current.status = 'finished';
        current.finishedAt = now;
        current.pendingAction = null;
        current.result = {
          winner: oppositeSide(side),
          reason: 'TIMEOUT',
        };
        return current;
      }

      const existingMoves = normalizeMoves(current.moves);
      const replayed = replayOnlineMoves(existingMoves);
      const validation = validateMove(replayed.board, from, to, side);

      if (!validation.valid) {
        rejectError = {
          status: 400,
          payload: {
            error: 'ILLEGAL_MOVE',
            errorCode: validation.errorCode,
            title: validation.title,
            reason: validation.reason,
          },
        };
        return;
      }

      const captured = replayed.board[to.row][to.col];
      const nextBoard = applyMove(replayed.board, from, to);
      const nextTurn = oppositeSide(side);
      const nextHash = getBoardHash(nextBoard, nextTurn);
      const nextHashHistory = [...replayed.hashHistory, nextHash];
      const nextHalfMoves = captured ? 0 : replayed.halfMovesWithoutCapture + 1;

      const updatedMoves = [...existingMoves, { from, to, side, at: now }];

      current.moves = updatedMoves;
      current.turn = nextTurn;
      current.lastMoveAt = now;
      current.clockMs = {
        ...current.clockMs,
        [side]: remaining,
      };
      current.pendingAction = null;

      const endStatus = evaluateGameStatus(
        nextBoard,
        nextTurn,
        nextHashHistory,
        nextHalfMoves
      );

      if (endStatus) {
        current.status = 'finished';
        current.finishedAt = now;
        current.result = {
          winner: endStatus.winner,
          reason: endStatus.reason,
        };
      }

      return current;
    });

    if (rejectError !== null) {
      const err = rejectError as { status: number; payload: Record<string, unknown> };
      return NextResponse.json(err.payload, { status: err.status });
    }

    if (!tx.committed) {
      return NextResponse.json({ error: 'MOVE_CONFLICT' }, { status: 409 });
    }

    return NextResponse.json({ ok: true, timedOut });
  } catch (err) {
    console.error('[POST /api/online/rooms/[code]/move]', err);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
