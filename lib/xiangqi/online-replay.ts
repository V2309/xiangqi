import {
  applyMove,
  createInitialBoard,
  evaluateGameStatus,
  formatVietnameseNotation,
  getBoardHash,
  isInCheck,
  oppositeSide,
} from './engine';
import {
  BoardGrid,
  GameResult,
  MoveRecord,
  OnlineMovePayload,
  Piece,
  Position,
  Side,
} from './types';

export interface ReplayedOnlineGame {
  board: BoardGrid;
  turn: Side;
  lastMove: { from: Position; to: Position } | null;
  moveHistory: MoveRecord[];
  capturedByRed: Piece[];
  capturedByBlack: Piece[];
  hashHistory: string[];
  halfMovesWithoutCapture: number;
  endStatus: GameResult | null;
}

/**
 * Firebase RTDB can serialize sparse/push arrays as objects keyed by index.
 * Normalize to a clean ordered array of moves.
 */
export function normalizeMoves(
  raw: OnlineMovePayload[] | Record<string, OnlineMovePayload> | null | undefined
): OnlineMovePayload[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((m): m is OnlineMovePayload => Boolean(m && m.from && m.to));
  }
  return Object.keys(raw)
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => raw[k])
    .filter((m): m is OnlineMovePayload => Boolean(m && m.from && m.to));
}

/**
 * Deterministically reconstructs full match state from the ordered move list.
 * Shared between Next.js server API routes and client realtime hook so both
 * always agree 100% on board state, move notation, captures, and draw hashes.
 */
export function replayOnlineMoves(
  rawMoves: OnlineMovePayload[] | Record<string, OnlineMovePayload> | null | undefined
): ReplayedOnlineGame {
  const moves = normalizeMoves(rawMoves);

  let board = createInitialBoard();
  let turn: Side = 'red';
  let lastMove: { from: Position; to: Position } | null = null;
  const moveHistory: MoveRecord[] = [];
  const capturedByRed: Piece[] = [];
  const capturedByBlack: Piece[] = [];
  const hashHistory: string[] = [getBoardHash(board, 'red')];
  let halfMovesWithoutCapture = 0;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const piece = board[m.from.row]?.[m.from.col];
    if (!piece) break;

    const captured = board[m.to.row]?.[m.to.col] ?? null;
    const notation = formatVietnameseNotation(board, m.from, m.to);
    const nextBoard = applyMove(board, m.from, m.to);
    const nextTurn = oppositeSide(turn);
    const gaveCheck = isInCheck(nextBoard, nextTurn);
    const nextHash = getBoardHash(nextBoard, nextTurn);
    const nextHalfMoves = captured ? 0 : halfMovesWithoutCapture + 1;

    moveHistory.push({
      moveNumber: i + 1,
      side: turn,
      from: m.from,
      to: m.to,
      piece,
      captured,
      notation,
      gaveCheck,
      boardHash: nextHash,
    });

    if (captured) {
      if (turn === 'red') capturedByRed.push(captured);
      else capturedByBlack.push(captured);
    }

    board = nextBoard;
    turn = nextTurn;
    lastMove = { from: m.from, to: m.to };
    hashHistory.push(nextHash);
    halfMovesWithoutCapture = nextHalfMoves;
  }

  const endStatus = evaluateGameStatus(board, turn, hashHistory, halfMovesWithoutCapture);

  return {
    board,
    turn,
    lastMove,
    moveHistory,
    capturedByRed,
    capturedByBlack,
    hashHistory,
    halfMovesWithoutCapture,
    endStatus,
  };
}
