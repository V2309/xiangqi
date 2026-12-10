export type Side = 'red' | 'black';

export type PieceType =
  | 'general'   // Tướng / Soái (帥 / 將)
  | 'advisor'   // Sĩ (仕 / 士)
  | 'elephant'  // Tượng / Tịnh (相 / 象)
  | 'horse'     // Mã (傌 / 馬)
  | 'chariot'   // Xe (俥 / 車)
  | 'cannon'    // Pháo (炮 / 砲)
  | 'soldier';  // Tốt / Binh (兵 / 卒)

export interface Piece {
  id: string;
  side: Side;
  type: PieceType;
}

export interface Position {
  row: number; // 0 (top, Black side) -> 9 (bottom, Red side)
  col: number; // 0 (left) -> 8 (right)
}

export type BoardGrid = (Piece | null)[][]; // 10 rows x 9 cols

export interface Move {
  from: Position;
  to: Position;
  piece: Piece;
  captured: Piece | null;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GameMode = 'ai' | 'pvp' | 'aivai' | 'online';

export type AiMatchSpeed = 'slow' | 'normal' | 'fast';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

export type LabelStyle = 'hanzi' | 'bilingual';

export type Language = 'vi' | 'en';

export type RuleErrorCode =
  | 'WRONG_TURN'
  | 'OUT_OF_BOUNDS'
  | 'NO_PIECE'
  | 'SAME_SQUARE'
  | 'CAPTURE_OWN_PIECE'
  | 'GENERAL_OUTSIDE_PALACE'
  | 'GENERAL_INVALID_STEP'
  | 'FLYING_GENERAL'
  | 'ADVISOR_OUTSIDE_PALACE'
  | 'ADVISOR_INVALID_STEP'
  | 'ELEPHANT_CROSS_RIVER'
  | 'ELEPHANT_INVALID_STEP'
  | 'ELEPHANT_BLOCKED_EYE'
  | 'HORSE_INVALID_STEP'
  | 'HORSE_HOBBLED'
  | 'CHARIOT_NOT_STRAIGHT'
  | 'CHARIOT_BLOCKED'
  | 'CANNON_NOT_STRAIGHT'
  | 'CANNON_MOVE_BLOCKED'
  | 'CANNON_CAPTURE_NO_SCREEN'
  | 'CANNON_CAPTURE_TOO_MANY_SCREENS'
  | 'SOLDIER_BACKWARD'
  | 'SOLDIER_SIDEWAYS_BEFORE_RIVER'
  | 'SOLDIER_INVALID_STEP'
  | 'SELF_CHECK'
  | 'MUST_RESOLVE_CHECK';

export interface MoveValidationResult {
  valid: boolean;
  errorCode?: RuleErrorCode;
  title?: string;
  reason?: string;
  /** Squares that visually explain why the move is illegal (e.g., blocking horse leg, elephant eye, checking attacker) */
  highlightSquares?: Position[];
}

export interface RuleViolationLog {
  id: string;
  timestamp: string;
  moveNumber: number;
  side: Side;
  code: RuleErrorCode;
  title: string;
  reason: string;
  from?: Position;
  to?: Position;
}

export interface BoardAuditCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface MoveRecord {
  moveNumber: number;
  side: Side;
  from: Position;
  to: Position;
  piece: Piece;
  captured: Piece | null;
  notation: string;
  gaveCheck: boolean;
  boardHash: string;
}

export type GameEndReason =
  | 'CHECKMATE'
  | 'STALEMATE'
  | 'RESIGNATION'
  | 'TIMEOUT'
  | 'ABANDONED'
  | 'DRAW_AGREED'
  | 'DRAW_REPETITION'
  | 'DRAW_60_MOVES'
  | 'DRAW_INSUFFICIENT_MATERIAL';

export interface GameResult {
  winner: Side | 'draw';
  reason: GameEndReason;
  headline: string;
  detail: string;
}

export type TimeControlOption = 300 | 600 | 900;

export type PreferredSide = Side | 'random';

export type OnlineRoomStatus = 'waiting' | 'playing' | 'finished';

export interface OnlinePlayerInfo {
  id: string;
  name: string;
  joinedAt: number;
}

export interface OnlinePresenceInfo {
  online: boolean;
  lastSeen: number;
}

export interface OnlineMovePayload {
  from: Position;
  to: Position;
  side: Side;
  at: number;
}

export type OnlinePendingActionType = 'draw' | 'undo' | 'rematch';

export interface PendingOnlineAction {
  type: OnlinePendingActionType;
  fromSide: Side;
  createdAt: number;
}

export interface OnlineRoomResult {
  winner: Side | 'draw';
  reason: GameEndReason;
  resignedBy?: Side;
}

export interface OnlineRoomState {
  code: string;
  status: OnlineRoomStatus;
  timeControlSec: TimeControlOption;
  createdAt: number;
  startedAt: number | null;
  lastMoveAt: number | null;
  turn: Side;
  players: {
    red?: OnlinePlayerInfo | null;
    black?: OnlinePlayerInfo | null;
  };
  presence?: {
    red?: OnlinePresenceInfo | null;
    black?: OnlinePresenceInfo | null;
  };
  clockMs: {
    red: number;
    black: number;
  };
  moves?: OnlineMovePayload[] | Record<string, OnlineMovePayload>;
  pendingAction?: PendingOnlineAction | null;
  result?: OnlineRoomResult | null;
  finishedAt?: number | null;
  nextRoomCode?: string | null;
}
