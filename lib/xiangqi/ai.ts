import {
  applyMove,
  BOARD_COLS,
  BOARD_ROWS,
  getAllLegalMoves,
  getBoardHash,
  oppositeSide,
  validateMove,
} from './engine';
import { BoardGrid, Difficulty, Move, PieceType, Position, Side } from './types';

// Compact Int8 piece encoding for fast search:
// Positive = Red, Negative = Black
// 1: General, 2: Advisor, 3: Elephant, 4: Horse, 5: Chariot, 6: Cannon, 7: Soldier
const EMPTY = 0;
const GENERAL = 1;
const ADVISOR = 2;
const ELEPHANT = 3;
const HORSE = 4;
const CHARIOT = 5;
const CANNON = 6;
const SOLDIER = 7;

const TYPE_TO_CODE: Record<PieceType, number> = {
  general: GENERAL,
  advisor: ADVISOR,
  elephant: ELEPHANT,
  horse: HORSE,
  chariot: CHARIOT,
  cannon: CANNON,
  soldier: SOLDIER,
};

const BASE_VALUES = [0, 10000, 120, 120, 270, 600, 285, 65];

// Piece-Square Tables (oriented from Red's perspective: row 0 = Black back rank, row 9 = Red back rank)
// Mirrored vertically for Black: blackIdx = (9 - r) * 9 + c

const PST_SOLDIER = new Int16Array([
  9, 9, 9, 11, 13, 11, 9, 9, 9,
  19, 24, 34, 42, 44, 42, 34, 24, 19,
  19, 24, 32, 37, 37, 37, 32, 24, 19,
  19, 23, 27, 29, 30, 29, 27, 23, 19,
  14, 18, 20, 27, 29, 27, 20, 18, 14,
  7, 0, 13, 0, 16, 0, 13, 0, 7,
  7, 0, 7, 0, 15, 0, 7, 0, 7,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
]);

const PST_HORSE = new Int16Array([
  4, 8, 16, 12, 4, 12, 16, 8, 4,
  4, 10, 28, 16, 8, 16, 28, 10, 4,
  12, 14, 16, 20, 18, 20, 16, 14, 12,
  8, 24, 18, 24, 20, 24, 18, 24, 8,
  6, 16, 14, 18, 16, 18, 14, 16, 6,
  4, 12, 16, 14, 12, 14, 16, 12, 4,
  2, 6, 8, 6, 10, 6, 8, 6, 2,
  4, 2, 8, 8, 4, 8, 8, 2, 4,
  0, 2, 4, 4, -2, 4, 4, 2, 0,
  0, -4, 0, 0, 0, 0, 0, -4, 0,
]);

const PST_CHARIOT = new Int16Array([
  14, 14, 12, 18, 16, 18, 12, 14, 14,
  16, 20, 18, 24, 26, 24, 18, 20, 16,
  12, 12, 12, 18, 18, 18, 12, 12, 12,
  12, 18, 16, 22, 22, 22, 16, 18, 12,
  12, 14, 12, 18, 18, 18, 12, 14, 12,
  12, 16, 14, 20, 20, 20, 14, 16, 12,
  6, 10, 8, 14, 14, 14, 8, 10, 6,
  4, 8, 6, 14, 12, 14, 6, 8, 4,
  8, 4, 8, 16, 8, 16, 8, 4, 8,
  -2, 10, 6, 14, 12, 14, 6, 10, -2,
]);

const PST_CANNON = new Int16Array([
  6, 4, 0, -10, -12, -10, 0, 4, 6,
  2, 2, 0, -4, -14, -4, 0, 2, 2,
  2, 2, 0, -10, -8, -10, 0, 2, 2,
  0, 0, -2, 4, 10, 4, -2, 0, 0,
  0, 0, 0, 2, 8, 2, 0, 0, 0,
  -2, 0, 4, 2, 6, 2, 4, 0, -2,
  0, 0, 0, 2, 4, 2, 0, 0, 0,
  4, 0, 8, 6, 12, 6, 8, 0, 4,
  0, 2, 4, 6, 6, 6, 4, 2, 0,
  0, 0, 2, 6, 6, 6, 2, 0, 0,
]);

const PST_ADVISOR = new Int16Array([
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 4, 0, 4, 0, 0, 0,
  0, 0, 0, 0, 8, 0, 0, 0, 0,
  0, 0, 0, 6, 0, 6, 0, 0, 0,
]);

const PST_ELEPHANT = new Int16Array([
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 4, 0, 0, 0, 4, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  2, 0, 0, 0, 10, 0, 0, 0, 2,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 4, 0, 0, 0, 4, 0, 0,
]);

const PST_GENERAL = new Int16Array([
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 1, 1, 1, 0, 0, 0,
  0, 0, 0, 2, 2, 2, 0, 0, 0,
  0, 0, 0, 8, 12, 8, 0, 0, 0,
]);

const PST_TABLES = [
  null,
  PST_GENERAL,
  PST_ADVISOR,
  PST_ELEPHANT,
  PST_HORSE,
  PST_CHARIOT,
  PST_CANNON,
  PST_SOLDIER,
];

function boardToFlat(board: BoardGrid): Int8Array {
  const flat = new Int8Array(90);
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (p) {
        const code = TYPE_TO_CODE[p.type];
        flat[r * 9 + c] = p.side === 'red' ? code : -code;
      }
    }
  }
  return flat;
}

function evaluateFlat(flat: Int8Array, sideSign: number, usePst: boolean): number {
  let score = 0;
  for (let idx = 0; idx < 90; idx++) {
    const p = flat[idx];
    if (p === 0) continue;
    const absP = p > 0 ? p : -p;
    let val = BASE_VALUES[absP];
    if (usePst) {
      const table = PST_TABLES[absP];
      if (table) {
        if (p > 0) {
          val += table[idx];
        } else {
          const r = (idx / 9) | 0;
          const c = idx - r * 9;
          val += table[(9 - r) * 9 + c];
        }
      }
    }
    score += p > 0 ? val : -val;
  }
  return score * sideSign;
}

function findGeneralIdx(flat: Int8Array, sideSign: number): number {
  const target = sideSign * GENERAL;
  const rStart = sideSign === 1 ? 7 : 0;
  const rEnd = sideSign === 1 ? 9 : 2;
  for (let r = rStart; r <= rEnd; r++) {
    const base = r * 9;
    for (let c = 3; c <= 5; c++) {
      if (flat[base + c] === target) return base + c;
    }
  }
  return -1;
}

function isFlyingGeneralFlat(flat: Int8Array): boolean {
  const rGen = findGeneralIdx(flat, 1);
  const bGen = findGeneralIdx(flat, -1);
  if (rGen < 0 || bGen < 0) return false;
  const rCol = rGen % 9;
  const bCol = bGen % 9;
  if (rCol !== bCol) return false;
  const rRow = (rGen / 9) | 0;
  const bRow = (bGen / 9) | 0;
  for (let r = bRow + 1; r < rRow; r++) {
    if (flat[r * 9 + rCol] !== EMPTY) return false;
  }
  return true;
}

/**
 * Checks if `sideSign`'s General is currently under attack on the flat board.
 */
function isInCheckFlat(flat: Int8Array, sideSign: number): boolean {
  const genIdx = findGeneralIdx(flat, sideSign);
  if (genIdx < 0) return true;
  if (isFlyingGeneralFlat(flat)) return true;

  const gRow = (genIdx / 9) | 0;
  const gCol = genIdx - gRow * 9;
  const enemy = -sideSign;

  // 1. Chariot & Cannon along 4 orthogonal rays
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let d = 0; d < 4; d++) {
    const dr = dirs[d][0];
    const dc = dirs[d][1];
    let r = gRow + dr;
    let c = gCol + dc;
    let screens = 0;
    while (r >= 0 && r < 10 && c >= 0 && c < 9) {
      const p = flat[r * 9 + c];
      if (p !== EMPTY) {
        if (screens === 0) {
          if (p === enemy * CHARIOT) return true;
          screens = 1;
        } else {
          if (p === enemy * CANNON) return true;
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  // 2. Enemy Horse attacks (check reverse-L and verify horse's leg)
  const horseOffsets = [
    [-2, -1, -1, -1],
    [-2, 1, -1, 1],
    [2, -1, 1, -1],
    [2, 1, 1, 1],
    [-1, -2, -1, -1],
    [-1, 2, -1, 1],
    [1, -2, 1, -1],
    [1, 2, 1, 1],
  ];
  const enemyHorse = enemy * HORSE;
  for (let i = 0; i < 8; i++) {
    const hr = gRow + horseOffsets[i][0];
    const hc = gCol + horseOffsets[i][1];
    if (hr < 0 || hr >= 10 || hc < 0 || hc >= 9) continue;
    if (flat[hr * 9 + hc] === enemyHorse) {
      // Leg square relative to horse: move 1 step toward general along the 2-step axis
      const legR = gRow + horseOffsets[i][2];
      const legC = gCol + horseOffsets[i][3];
      if (flat[legR * 9 + legC] === EMPTY) return true;
    }
  }

  // 3. Enemy Soldier attacks
  const enemySoldier = enemy * SOLDIER;
  // Soldier attacking forward: Red general (row 7..9) attacked by Black soldier at gRow - 1
  const frontRow = gRow - sideSign;
  if (frontRow >= 0 && frontRow < 10 && flat[frontRow * 9 + gCol] === enemySoldier) {
    return true;
  }
  if (gCol > 0 && flat[gRow * 9 + (gCol - 1)] === enemySoldier) {
    return true;
  }
  if (gCol < 8 && flat[gRow * 9 + (gCol + 1)] === enemySoldier) {
    return true;
  }

  return false;
}

// Encoded move: (from << 7) | to
function generatePseudoMoves(
  flat: Int8Array,
  sideSign: number,
  capturesOnly: boolean
): number[] {
  const moves: number[] = [];

  for (let from = 0; from < 90; from++) {
    const p = flat[from];
    if (p === EMPTY || (p > 0 ? 1 : -1) !== sideSign) continue;
    const type = p > 0 ? p : -p;
    const r = (from / 9) | 0;
    const c = from - r * 9;

    switch (type) {
      case GENERAL: {
        const minR = sideSign === 1 ? 7 : 0;
        const maxR = sideSign === 1 ? 9 : 2;
        const steps = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ];
        for (let i = 0; i < 4; i++) {
          const nr = steps[i][0];
          const nc = steps[i][1];
          if (nr < minR || nr > maxR || nc < 3 || nc > 5) continue;
          const to = nr * 9 + nc;
          const target = flat[to];
          if (target !== EMPTY && (target > 0 ? 1 : -1) === sideSign) continue;
          if (capturesOnly && target === EMPTY) continue;
          moves.push((from << 7) | to);
        }
        break;
      }

      case ADVISOR: {
        const minR = sideSign === 1 ? 7 : 0;
        const maxR = sideSign === 1 ? 9 : 2;
        const steps = [
          [r - 1, c - 1],
          [r - 1, c + 1],
          [r + 1, c - 1],
          [r + 1, c + 1],
        ];
        for (let i = 0; i < 4; i++) {
          const nr = steps[i][0];
          const nc = steps[i][1];
          if (nr < minR || nr > maxR || nc < 3 || nc > 5) continue;
          const to = nr * 9 + nc;
          const target = flat[to];
          if (target !== EMPTY && (target > 0 ? 1 : -1) === sideSign) continue;
          if (capturesOnly && target === EMPTY) continue;
          moves.push((from << 7) | to);
        }
        break;
      }

      case ELEPHANT: {
        const minR = sideSign === 1 ? 5 : 0;
        const maxR = sideSign === 1 ? 9 : 4;
        const steps = [
          [-2, -2],
          [-2, 2],
          [2, -2],
          [2, 2],
        ];
        for (let i = 0; i < 4; i++) {
          const nr = r + steps[i][0];
          const nc = c + steps[i][1];
          if (nr < minR || nr > maxR || nc < 0 || nc > 8) continue;
          const eye = (r + steps[i][0] / 2) * 9 + (c + steps[i][1] / 2);
          if (flat[eye] !== EMPTY) continue;
          const to = nr * 9 + nc;
          const target = flat[to];
          if (target !== EMPTY && (target > 0 ? 1 : -1) === sideSign) continue;
          if (capturesOnly && target === EMPTY) continue;
          moves.push((from << 7) | to);
        }
        break;
      }

      case HORSE: {
        const jumps = [
          [-2, -1, -1, 0],
          [-2, 1, -1, 0],
          [2, -1, 1, 0],
          [2, 1, 1, 0],
          [-1, -2, 0, -1],
          [1, -2, 0, -1],
          [-1, 2, 0, 1],
          [1, 2, 0, 1],
        ];
        for (let i = 0; i < 8; i++) {
          const nr = r + jumps[i][0];
          const nc = c + jumps[i][1];
          if (nr < 0 || nr >= 10 || nc < 0 || nc >= 9) continue;
          const leg = (r + jumps[i][2]) * 9 + (c + jumps[i][3]);
          if (flat[leg] !== EMPTY) continue;
          const to = nr * 9 + nc;
          const target = flat[to];
          if (target !== EMPTY && (target > 0 ? 1 : -1) === sideSign) continue;
          if (capturesOnly && target === EMPTY) continue;
          moves.push((from << 7) | to);
        }
        break;
      }

      case CHARIOT: {
        const dirs = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (let d = 0; d < 4; d++) {
          let nr = r + dirs[d][0];
          let nc = c + dirs[d][1];
          while (nr >= 0 && nr < 10 && nc >= 0 && nc < 9) {
            const to = nr * 9 + nc;
            const target = flat[to];
            if (target === EMPTY) {
              if (!capturesOnly) moves.push((from << 7) | to);
            } else {
              if ((target > 0 ? 1 : -1) !== sideSign) {
                moves.push((from << 7) | to);
              }
              break;
            }
            nr += dirs[d][0];
            nc += dirs[d][1];
          }
        }
        break;
      }

      case CANNON: {
        const dirs = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (let d = 0; d < 4; d++) {
          let nr = r + dirs[d][0];
          let nc = c + dirs[d][1];
          let jumped = false;
          while (nr >= 0 && nr < 10 && nc >= 0 && nc < 9) {
            const to = nr * 9 + nc;
            const target = flat[to];
            if (!jumped) {
              if (target === EMPTY) {
                if (!capturesOnly) moves.push((from << 7) | to);
              } else {
                jumped = true;
              }
            } else if (target !== EMPTY) {
              if ((target > 0 ? 1 : -1) !== sideSign) {
                moves.push((from << 7) | to);
              }
              break;
            }
            nr += dirs[d][0];
            nc += dirs[d][1];
          }
        }
        break;
      }

      case SOLDIER: {
        const forward = -sideSign;
        const nr = r + forward;
        if (nr >= 0 && nr < 10) {
          const to = nr * 9 + c;
          const target = flat[to];
          if (
            (target === EMPTY && !capturesOnly) ||
            (target !== EMPTY && (target > 0 ? 1 : -1) !== sideSign)
          ) {
            moves.push((from << 7) | to);
          }
        }
        const crossed = sideSign === 1 ? r <= 4 : r >= 5;
        if (crossed) {
          if (c > 0) {
            const to = r * 9 + (c - 1);
            const target = flat[to];
            if (
              (target === EMPTY && !capturesOnly) ||
              (target !== EMPTY && (target > 0 ? 1 : -1) !== sideSign)
            ) {
              moves.push((from << 7) | to);
            }
          }
          if (c < 8) {
            const to = r * 9 + (c + 1);
            const target = flat[to];
            if (
              (target === EMPTY && !capturesOnly) ||
              (target !== EMPTY && (target > 0 ? 1 : -1) !== sideSign)
            ) {
              moves.push((from << 7) | to);
            }
          }
        }
        break;
      }
    }
  }

  return moves;
}

function scoreMoveForOrdering(
  flat: Int8Array,
  moveCode: number,
  killer1: number,
  killer2: number
): number {
  const from = moveCode >> 7;
  const to = moveCode & 127;
  const captured = flat[to];
  if (captured !== EMPTY) {
    const victim = captured > 0 ? captured : -captured;
    const attacker = flat[from] > 0 ? flat[from] : -flat[from];
    return 10000 + BASE_VALUES[victim] * 10 - BASE_VALUES[attacker];
  }
  if (moveCode === killer1) return 9000;
  if (moveCode === killer2) return 8500;
  return 0;
}

function orderMoves(
  flat: Int8Array,
  moves: number[],
  killer1 = 0,
  killer2 = 0
): void {
  const scores = new Int32Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    scores[i] = scoreMoveForOrdering(flat, moves[i], killer1, killer2);
  }
  // Simple insertion sort (very fast for typical 20-45 Xiangqi moves)
  for (let i = 1; i < moves.length; i++) {
    const m = moves[i];
    const s = scores[i];
    let j = i - 1;
    while (j >= 0 && scores[j] < s) {
      moves[j + 1] = moves[j];
      scores[j + 1] = scores[j];
      j--;
    }
    moves[j + 1] = m;
    scores[j + 1] = s;
  }
}

interface SearchContext {
  deadline: number;
  aborted: boolean;
  nodes: number;
  usePst: boolean;
  useQuiescence: boolean;
  killers: Int32Array; // 2 killer slots per ply (max 16)
}

const INF = 1000000;
const MATE_SCORE = 500000;

function quiescence(
  flat: Int8Array,
  alpha: number,
  beta: number,
  sideSign: number,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 2047) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const standPat = evaluateFlat(flat, sideSign, ctx.usePst);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth <= 0) return alpha;

  const captures = generatePseudoMoves(flat, sideSign, true);
  orderMoves(flat, captures);

  for (let i = 0; i < captures.length; i++) {
    const m = captures[i];
    const from = m >> 7;
    const to = m & 127;
    const captured = flat[to];

    flat[to] = flat[from];
    flat[from] = EMPTY;

    if (isInCheckFlat(flat, sideSign)) {
      flat[from] = flat[to];
      flat[to] = captured;
      continue;
    }

    const score = -quiescence(flat, -beta, -alpha, -sideSign, qDepth - 1, ctx);

    flat[from] = flat[to];
    flat[to] = captured;

    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  flat: Int8Array,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  sideSign: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 2047) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  if (depth <= 0) {
    return ctx.useQuiescence
      ? quiescence(flat, alpha, beta, sideSign, 4, ctx)
      : evaluateFlat(flat, sideSign, ctx.usePst);
  }

  const moves = generatePseudoMoves(flat, sideSign, false);
  const kBase = Math.min(ply, 15) * 2;
  orderMoves(flat, moves, ctx.killers[kBase], ctx.killers[kBase + 1]);

  let legalCount = 0;
  let bestScore = -INF;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const from = m >> 7;
    const to = m & 127;
    const captured = flat[to];

    flat[to] = flat[from];
    flat[from] = EMPTY;

    if (isInCheckFlat(flat, sideSign)) {
      flat[from] = flat[to];
      flat[to] = captured;
      continue;
    }

    legalCount++;
    const score = -negamax(
      flat,
      depth - 1,
      ply + 1,
      -beta,
      -alpha,
      -sideSign,
      ctx
    );

    flat[from] = flat[to];
    flat[to] = captured;

    if (ctx.aborted) return 0;

    if (score > bestScore) {
      bestScore = score;
    }
    if (score > alpha) {
      alpha = score;
    }
    if (alpha >= beta) {
      if (captured === EMPTY) {
        ctx.killers[kBase + 1] = ctx.killers[kBase];
        ctx.killers[kBase] = m;
      }
      return beta;
    }
  }

  if (legalCount === 0) {
    // In Xiangqi, both checkmate and stalemate are losses for the side with no legal moves
    return -MATE_SCORE + ply;
  }

  return bestScore;
}

// Classic opening responses for variety on move 1-2
const OPENING_MOVES_RED: Array<{ from: Position; to: Position }> = [
  { from: { row: 7, col: 1 }, to: { row: 7, col: 4 } }, // Pháo đầu (P8-5)
  { from: { row: 7, col: 7 }, to: { row: 7, col: 4 } }, // Pháo đầu (P2-5)
  { from: { row: 6, col: 2 }, to: { row: 5, col: 2 } }, // Tiên nhân chỉ lộ (B7.1)
  { from: { row: 6, col: 6 }, to: { row: 5, col: 6 } }, // Tiên nhân chỉ lộ (B3.1)
  { from: { row: 9, col: 2 }, to: { row: 7, col: 4 } }, // Phi tượng cuộc (T7.5)
  { from: { row: 9, col: 7 }, to: { row: 7, col: 6 } }, // Khởi mã cuộc (M2.3)
];

const OPENING_MOVES_BLACK: Array<{ from: Position; to: Position }> = [
  { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } }, // Bình phong mã (M2.3)
  { from: { row: 0, col: 7 }, to: { row: 2, col: 6 } }, // Bình phong mã (M8.7)
  { from: { row: 2, col: 1 }, to: { row: 2, col: 4 } }, // Thuận pháo / Nghịch pháo (P2-5)
  { from: { row: 2, col: 7 }, to: { row: 2, col: 4 } }, // Thuận pháo / Nghịch pháo (P8-5)
  { from: { row: 3, col: 2 }, to: { row: 4, col: 2 } }, // B3.1
  { from: { row: 3, col: 6 }, to: { row: 4, col: 6 } }, // B7.1
];

export interface AIMoveResult {
  move: Move;
  score: number;
  depthReached: number;
  nodesEvaluated: number;
}

/**
 * Computes the AI's move according to difficulty ('easy' | 'normal' | 'hard').
 * Guarantees 100% strictly legal moves verified by the rules engine.
 */
export function computeBestAIMove(
  board: BoardGrid,
  side: Side,
  difficulty: Difficulty,
  moveCount: number,
  recentHashes: string[] = []
): AIMoveResult | null {
  const legalMoves = getAllLegalMoves(board, side);
  if (legalMoves.length === 0) return null;
  if (legalMoves.length === 1) {
    return {
      move: legalMoves[0],
      score: 0,
      depthReached: 1,
      nodesEvaluated: 1,
    };
  }

  // Opening variety on the first move of each side (for normal & hard)
  if (moveCount <= 1 && difficulty !== 'easy') {
    const pool = side === 'red' ? OPENING_MOVES_RED : OPENING_MOVES_BLACK;
    const validOpenings = pool
      .map((cand) =>
        legalMoves.find(
          (m) =>
            m.from.row === cand.from.row &&
            m.from.col === cand.from.col &&
            m.to.row === cand.to.row &&
            m.to.col === cand.to.col
        )
      )
      .filter((m): m is Move => Boolean(m));

    if (validOpenings.length > 0) {
      const picked =
        validOpenings[Math.floor(Math.random() * validOpenings.length)];
      return {
        move: picked,
        score: 12,
        depthReached: 1,
        nodesEvaluated: 1,
      };
    }
  }

  const flat = boardToFlat(board);
  const sideSign = side === 'red' ? 1 : -1;

  const config =
    difficulty === 'easy'
      ? { maxDepth: 2, timeBudgetMs: 180, usePst: false, useQuiescence: false }
      : difficulty === 'normal'
      ? { maxDepth: 3, timeBudgetMs: 420, usePst: true, useQuiescence: false }
      : { maxDepth: 4, timeBudgetMs: 950, usePst: true, useQuiescence: true };

  const startTime = performance.now();
  const ctx: SearchContext = {
    deadline: startTime + config.timeBudgetMs,
    aborted: false,
    nodes: 0,
    usePst: config.usePst,
    useQuiescence: config.useQuiescence,
    killers: new Int32Array(32),
  };

  // Build repetition frequency map from recent board hashes
  const hashCounts = new Map<string, number>();
  for (let i = 0; i < recentHashes.length; i++) {
    const h = recentHashes[i];
    hashCounts.set(h, (hashCounts.get(h) ?? 0) + 1);
  }
  const nextTurnSide = oppositeSide(side);

  // Convert legalMoves to scored candidates
  const rootCandidates = legalMoves.map((move) => {
    const nextHash =
      recentHashes.length >= 2
        ? getBoardHash(applyMove(board, move.from, move.to), nextTurnSide)
        : '';
    return {
      move,
      code:
        ((move.from.row * 9 + move.from.col) << 7) |
        (move.to.row * 9 + move.to.col),
      repeatCount: nextHash ? (hashCounts.get(nextHash) ?? 0) : 0,
      score: -INF,
    };
  });

  // Initial ordering: captures first
  rootCandidates.sort(
    (a, b) =>
      scoreMoveForOrdering(flat, b.code, 0, 0) -
      scoreMoveForOrdering(flat, a.code, 0, 0)
  );

  let bestMove = rootCandidates[0].move;
  let bestScore = -INF;
  let depthReached = 1;

  // Iterative deepening from depth 1 to maxDepth
  for (let depth = 1; depth <= config.maxDepth; depth++) {
    let alpha = -INF;
    const beta = INF;
    let iterBestMove = rootCandidates[0].move;
    let iterBestScore = -INF;

    for (let i = 0; i < rootCandidates.length; i++) {
      const cand = rootCandidates[i];
      const from = cand.code >> 7;
      const to = cand.code & 127;
      const captured = flat[to];

      flat[to] = flat[from];
      flat[from] = EMPTY;

      let score = -negamax(
        flat,
        depth - 1,
        1,
        -beta,
        -alpha,
        -sideSign,
        ctx
      );

      flat[from] = flat[to];
      flat[to] = captured;

      if (ctx.aborted) break;

      // Slight random tie-breaker so AI plays natural varied games
      const jitter =
        difficulty === 'easy'
          ? (Math.random() - 0.5) * 45
          : difficulty === 'normal'
          ? (Math.random() - 0.5) * 8
          : (Math.random() - 0.5) * 2;
      score += jitter;

      // Discourage repeating earlier board positions unless clearly losing
      if (cand.repeatCount > 0 && score > -80) {
        score -= cand.repeatCount >= 2 ? 120 : 45;
      }

      cand.score = score;

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = cand.move;
      }
      if (score > alpha) {
        alpha = score;
      }
    }

    if (!ctx.aborted) {
      bestMove = iterBestMove;
      bestScore = iterBestScore;
      depthReached = depth;
      // Sort root candidates by score for next iteration's alpha-beta efficiency
      rootCandidates.sort((a, b) => b.score - a.score);
      // Early stop if forced mate found
      if (bestScore > MATE_SCORE - 100) break;
    } else {
      break;
    }
  }

  // Easy mode: occasionally pick 2nd or 3rd candidate if it doesn't blunder immediately
  if (difficulty === 'easy' && rootCandidates.length >= 3) {
    const topScore = rootCandidates[0].score;
    const playable = rootCandidates
      .slice(0, 4)
      .filter((c) => topScore - c.score < 95);
    if (playable.length > 1 && Math.random() < 0.45) {
      const pick = playable[Math.floor(Math.random() * playable.length)];
      bestMove = pick.move;
      bestScore = pick.score;
    }
  }

  // Final defensive check with the strict rules engine
  const check = validateMove(board, bestMove.from, bestMove.to, side);
  if (!check.valid) {
    bestMove = legalMoves[0];
  }

  return {
    move: bestMove,
    score: Math.round(bestScore),
    depthReached,
    nodesEvaluated: ctx.nodes,
  };
}
