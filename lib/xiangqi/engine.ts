import {
  BoardAuditCheck,
  BoardGrid,
  GameResult,
  Move,
  MoveValidationResult,
  Piece,
  PieceType,
  Position,
  Side,
} from './types';

export const BOARD_ROWS = 10;
export const BOARD_COLS = 9;

export const PIECE_LABELS: Record<
  Side,
  Record<PieceType, { hanzi: string; viet: string; short: string }>
> = {
  red: {
    general: { hanzi: '帥', viet: 'Tướng', short: 'Tg' },
    advisor: { hanzi: '仕', viet: 'Sĩ', short: 'S' },
    elephant: { hanzi: '相', viet: 'Tượng', short: 'T' },
    horse: { hanzi: '傌', viet: 'Mã', short: 'M' },
    chariot: { hanzi: '俥', viet: 'Xe', short: 'X' },
    cannon: { hanzi: '炮', viet: 'Pháo', short: 'P' },
    soldier: { hanzi: '兵', viet: 'Binh', short: 'B' },
  },
  black: {
    general: { hanzi: '將', viet: 'Tướng', short: 'Tg' },
    advisor: { hanzi: '士', viet: 'Sĩ', short: 'S' },
    elephant: { hanzi: '象', viet: 'Tượng', short: 'T' },
    horse: { hanzi: '馬', viet: 'Mã', short: 'M' },
    chariot: { hanzi: '車', viet: 'Xe', short: 'X' },
    cannon: { hanzi: '砲', viet: 'Pháo', short: 'P' },
    soldier: { hanzi: '卒', viet: 'Tốt', short: 'B' },
  },
};

export const PIECE_MATERIAL_VALUE: Record<PieceType, number> = {
  general: 10000,
  chariot: 9,
  cannon: 4.5,
  horse: 4,
  advisor: 2,
  elephant: 2,
  soldier: 1,
};

export function oppositeSide(side: Side): Side {
  return side === 'red' ? 'black' : 'red';
}

export function isInBounds(pos: Position): boolean {
  return (
    pos.row >= 0 &&
    pos.row < BOARD_ROWS &&
    pos.col >= 0 &&
    pos.col < BOARD_COLS
  );
}

export function isInPalace(pos: Position, side: Side): boolean {
  if (pos.col < 3 || pos.col > 5) return false;
  return side === 'red'
    ? pos.row >= 7 && pos.row <= 9
    : pos.row >= 0 && pos.row <= 2;
}

export function hasCrossedRiver(row: number, side: Side): boolean {
  return side === 'red' ? row <= 4 : row >= 5;
}

export function createInitialBoard(): BoardGrid {
  const board: BoardGrid = Array.from({ length: BOARD_ROWS }, () =>
    Array.from({ length: BOARD_COLS }, () => null)
  );

  const place = (row: number, col: number, side: Side, type: PieceType, idx: number) => {
    board[row][col] = {
      id: `${side}-${type}-${idx}`,
      side,
      type,
    };
  };

  // Black pieces (top, rows 0-3)
  place(0, 0, 'black', 'chariot', 1);
  place(0, 1, 'black', 'horse', 1);
  place(0, 2, 'black', 'elephant', 1);
  place(0, 3, 'black', 'advisor', 1);
  place(0, 4, 'black', 'general', 1);
  place(0, 5, 'black', 'advisor', 2);
  place(0, 6, 'black', 'elephant', 2);
  place(0, 7, 'black', 'horse', 2);
  place(0, 8, 'black', 'chariot', 2);
  place(2, 1, 'black', 'cannon', 1);
  place(2, 7, 'black', 'cannon', 2);
  place(3, 0, 'black', 'soldier', 1);
  place(3, 2, 'black', 'soldier', 2);
  place(3, 4, 'black', 'soldier', 3);
  place(3, 6, 'black', 'soldier', 4);
  place(3, 8, 'black', 'soldier', 5);

  // Red pieces (bottom, rows 6-9)
  place(9, 0, 'red', 'chariot', 1);
  place(9, 1, 'red', 'horse', 1);
  place(9, 2, 'red', 'elephant', 1);
  place(9, 3, 'red', 'advisor', 1);
  place(9, 4, 'red', 'general', 1);
  place(9, 5, 'red', 'advisor', 2);
  place(9, 6, 'red', 'elephant', 2);
  place(9, 7, 'red', 'horse', 2);
  place(9, 8, 'red', 'chariot', 2);
  place(7, 1, 'red', 'cannon', 1);
  place(7, 7, 'red', 'cannon', 2);
  place(6, 0, 'red', 'soldier', 1);
  place(6, 2, 'red', 'soldier', 2);
  place(6, 4, 'red', 'soldier', 3);
  place(6, 6, 'red', 'soldier', 4);
  place(6, 8, 'red', 'soldier', 5);

  return board;
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function applyMove(board: BoardGrid, from: Position, to: Position): BoardGrid {
  const next = cloneBoard(board);
  const piece = next[from.row][from.col];
  next[to.row][to.col] = piece;
  next[from.row][from.col] = null;
  return next;
}

export function findGeneral(board: BoardGrid, side: Side): Position | null {
  const rowStart = side === 'red' ? 7 : 0;
  const rowEnd = side === 'red' ? 9 : 2;
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'general') {
        return { row: r, col: c };
      }
    }
  }
  // Fallback full scan for defensive integrity checks
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'general') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

/**
 * Checks whether the two Generals face each other directly on the same file with no piece in between.
 */
export function getFlyingGeneralPositions(
  board: BoardGrid
): [Position, Position] | null {
  const redGen = findGeneral(board, 'red');
  const blackGen = findGeneral(board, 'black');
  if (!redGen || !blackGen) return null;
  if (redGen.col !== blackGen.col) return null;

  const col = redGen.col;
  const minRow = Math.min(redGen.row, blackGen.row);
  const maxRow = Math.max(redGen.row, blackGen.row);

  for (let r = minRow + 1; r < maxRow; r++) {
    if (board[r][col] !== null) {
      return null;
    }
  }
  return [redGen, blackGen];
}

export function isFlyingGeneral(board: BoardGrid): boolean {
  return getFlyingGeneralPositions(board) !== null;
}

/**
 * Returns intervening occupied positions strictly between `from` and `to` on a straight line.
 */
function getLineObstacles(
  board: BoardGrid,
  from: Position,
  to: Position
): Position[] {
  const obstacles: Position[] = [];
  if (from.row === to.row) {
    const step = to.col > from.col ? 1 : -1;
    for (let c = from.col + step; c !== to.col; c += step) {
      if (board[from.row][c] !== null) {
        obstacles.push({ row: from.row, col: c });
      }
    }
  } else if (from.col === to.col) {
    const step = to.row > from.row ? 1 : -1;
    for (let r = from.row + step; r !== to.row; r += step) {
      if (board[r][from.col] !== null) {
        obstacles.push({ row: r, col: from.col });
      }
    }
  }
  return obstacles;
}

/**
 * Validates piece-specific geometric and obstruction rules (excluding turn, self-check, flying general).
 */
export function validatePiecePattern(
  board: BoardGrid,
  from: Position,
  to: Position,
  piece: Piece
): MoveValidationResult {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const absDr = Math.abs(dr);
  const absDc = Math.abs(dc);
  const target = board[to.row][to.col];

  switch (piece.type) {
    case 'general': {
      const oneOrthogonal = absDr + absDc === 1;
      if (!isInPalace(to, piece.side)) {
        return {
          valid: false,
          errorCode: 'GENERAL_OUTSIDE_PALACE',
          title: 'Tướng ra khỏi Cửu cung',
          reason:
            'Tướng chỉ được phép di chuyển bên trong phạm vi Cửu cung (3×3 ô của phe mình).',
          highlightSquares: [from, to],
        };
      }
      if (!oneOrthogonal) {
        return {
          valid: false,
          errorCode: 'GENERAL_INVALID_STEP',
          title: 'Nước đi Tướng không hợp lệ',
          reason:
            'Tướng chỉ được đi ngang hoặc dọc từng ô một (không được đi chéo hoặc nhảy nhiều ô).',
          highlightSquares: [from],
        };
      }
      return { valid: true };
    }

    case 'advisor': {
      const oneDiagonal = absDr === 1 && absDc === 1;
      if (!isInPalace(to, piece.side)) {
        return {
          valid: false,
          errorCode: 'ADVISOR_OUTSIDE_PALACE',
          title: 'Sĩ ra khỏi Cửu cung',
          reason:
            'Sĩ không được rời khỏi phạm vi Cửu cung 3×3 của phe mình.',
          highlightSquares: [from, to],
        };
      }
      if (!oneDiagonal) {
        return {
          valid: false,
          errorCode: 'ADVISOR_INVALID_STEP',
          title: 'Nước đi Sĩ không hợp lệ',
          reason:
            'Sĩ chỉ được đi chéo đúng 1 ô trong Cửu cung (không đi thẳng hoặc đi ngang).',
          highlightSquares: [from],
        };
      }
      return { valid: true };
    }

    case 'elephant': {
      if (hasCrossedRiver(to.row, piece.side)) {
        return {
          valid: false,
          errorCode: 'ELEPHANT_CROSS_RIVER',
          title: 'Tượng không được qua sông',
          reason:
            'Tượng chỉ được phép phòng thủ trên phần sân nhà, tuyệt đối không được vượt qua sông Sở Hà – Hán Giới.',
          highlightSquares: [from, to],
        };
      }
      if (absDr !== 2 || absDc !== 2) {
        return {
          valid: false,
          errorCode: 'ELEPHANT_INVALID_STEP',
          title: 'Nước đi Tượng không hợp lệ',
          reason:
            'Tượng phải đi chéo đúng 2 ô theo hình chữ Điền (2 ô ngang và 2 ô dọc).',
          highlightSquares: [from],
        };
      }
      const eye: Position = {
        row: from.row + dr / 2,
        col: from.col + dc / 2,
      };
      if (board[eye.row][eye.col] !== null) {
        return {
          valid: false,
          errorCode: 'ELEPHANT_BLOCKED_EYE',
          title: 'Bị cản mắt Tượng',
          reason:
            'Ô chính giữa đường bay của Tượng đang có quân đứng chắn (cản mắt Tượng), nên Tượng không thể bay qua.',
          highlightSquares: [eye],
        };
      }
      return { valid: true };
    }

    case 'horse': {
      const isLShape =
        (absDr === 2 && absDc === 1) || (absDr === 1 && absDc === 2);
      if (!isLShape) {
        return {
          valid: false,
          errorCode: 'HORSE_INVALID_STEP',
          title: 'Nước đi Mã không hợp lệ',
          reason:
            'Mã phải đi theo hình chữ Nhật (2 ô thẳng kết hợp 1 ô ngang hoặc ngược lại).',
          highlightSquares: [from],
        };
      }
      const leg: Position =
        absDr === 2
          ? { row: from.row + Math.sign(dr), col: from.col }
          : { row: from.row, col: from.col + Math.sign(dc) };

      if (board[leg.row][leg.col] !== null) {
        return {
          valid: false,
          errorCode: 'HORSE_HOBBLED',
          title: 'Bị cản chân Mã',
          reason:
            'Quân đứng sát cạnh theo hướng nhảy 2 ô đang cản chân Mã, nên Mã không thể nhảy tới ô này.',
          highlightSquares: [leg],
        };
      }
      return { valid: true };
    }

    case 'chariot': {
      if (dr !== 0 && dc !== 0) {
        return {
          valid: false,
          errorCode: 'CHARIOT_NOT_STRAIGHT',
          title: 'Xe phải đi thẳng',
          reason:
            'Xe chỉ được di chuyển theo hàng ngang hoặc cột dọc, không được đi chéo.',
          highlightSquares: [from],
        };
      }
      const obstacles = getLineObstacles(board, from, to);
      if (obstacles.length > 0) {
        return {
          valid: false,
          errorCode: 'CHARIOT_BLOCKED',
          title: 'Xe bị cản đường',
          reason:
            'Xe không được nhảy qua đầu quân khác. Đường đi đang có quân cản ở giữa.',
          highlightSquares: obstacles,
        };
      }
      return { valid: true };
    }

    case 'cannon': {
      if (dr !== 0 && dc !== 0) {
        return {
          valid: false,
          errorCode: 'CANNON_NOT_STRAIGHT',
          title: 'Pháo phải đi thẳng',
          reason:
            'Pháo chỉ được di chuyển hoặc ăn quân theo hàng ngang hoặc cột dọc.',
          highlightSquares: [from],
        };
      }
      const screens = getLineObstacles(board, from, to);
      if (target === null) {
        if (screens.length > 0) {
          return {
            valid: false,
            errorCode: 'CANNON_MOVE_BLOCKED',
            title: 'Pháo di chuyển bị cản đường',
            reason:
              'Khi di chuyển tới ô trống (không ăn quân), Pháo không được nhảy qua quân cản.',
            highlightSquares: screens,
          };
        }
        return { valid: true };
      } else {
        if (screens.length === 0) {
          return {
            valid: false,
            errorCode: 'CANNON_CAPTURE_NO_SCREEN',
            title: 'Pháo ăn quân thiếu ngòi',
            reason:
              'Pháo muốn ăn quân đối phương bắt buộc phải nhảy qua đúng 1 quân làm ngòi ở giữa.',
            highlightSquares: [from, to],
          };
        }
        if (screens.length > 1) {
          return {
            valid: false,
            errorCode: 'CANNON_CAPTURE_TOO_MANY_SCREENS',
            title: 'Pháo ăn quân có quá nhiều ngòi',
            reason: `Giữa Pháo và mục tiêu đang có ${screens.length} quân cản. Pháo chỉ được nhảy qua đúng 1 quân làm ngòi.`,
            highlightSquares: screens,
          };
        }
        return { valid: true };
      }
    }

    case 'soldier': {
      const forwardDir = piece.side === 'red' ? -1 : 1;
      if (dr * forwardDir < 0) {
        return {
          valid: false,
          errorCode: 'SOLDIER_BACKWARD',
          title: 'Tốt không được đi lùi',
          reason: 'Binh / Tốt tuyệt đối không bao giờ được đi lùi về phía sau.',
          highlightSquares: [from],
        };
      }
      if (absDr + absDc !== 1) {
        return {
          valid: false,
          errorCode: 'SOLDIER_INVALID_STEP',
          title: 'Nước đi Tốt không hợp lệ',
          reason: 'Binh / Tốt chỉ được đi mỗi lượt đúng 1 ô thẳng (hoặc ngang khi đã qua sông).',
          highlightSquares: [from],
        };
      }
      if (dc !== 0 && !hasCrossedRiver(from.row, piece.side)) {
        return {
          valid: false,
          errorCode: 'SOLDIER_SIDEWAYS_BEFORE_RIVER',
          title: 'Tốt chưa qua sông không được đi ngang',
          reason:
            'Binh / Tốt khi chưa vượt sông chỉ được tiến thẳng về phía trước, chưa được phép đi ngang.',
          highlightSquares: [from],
        };
      }
      return { valid: true };
    }
  }
}

/**
 * Finds all enemy pieces currently attacking `side`'s General.
 */
export function findCheckingPieces(board: BoardGrid, side: Side): Position[] {
  const genPos = findGeneral(board, side);
  if (!genPos) return [];

  const enemy = oppositeSide(side);
  const attackers: Position[] = [];

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== enemy) continue;
      // Advisors and Elephants cannot cross river/palace to capture the enemy general
      if (p.type === 'advisor' || p.type === 'elephant' || p.type === 'general') {
        continue;
      }
      const res = validatePiecePattern(board, { row: r, col: c }, genPos, p);
      if (res.valid) {
        attackers.push({ row: r, col: c });
      }
    }
  }
  return attackers;
}

export function isInCheck(board: BoardGrid, side: Side): boolean {
  return findCheckingPieces(board, side).length > 0;
}

/**
 * Full strict Xiangqi move validator returning exact violation diagnostics.
 */
export function validateMove(
  board: BoardGrid,
  from: Position,
  to: Position,
  currentTurn: Side
): MoveValidationResult {
  if (!isInBounds(from) || !isInBounds(to)) {
    return {
      valid: false,
      errorCode: 'OUT_OF_BOUNDS',
      title: 'Vị trí ngoài bàn cờ',
      reason: 'Tọa độ chọn nằm ngoài giới hạn 9×10 của bàn cờ.',
    };
  }

  if (from.row === to.row && from.col === to.col) {
    return {
      valid: false,
      errorCode: 'SAME_SQUARE',
      title: 'Trùng vị trí hiện tại',
      reason: 'Quân cờ cần di chuyển sang một giao điểm khác.',
    };
  }

  const piece = board[from.row][from.col];
  if (!piece) {
    return {
      valid: false,
      errorCode: 'NO_PIECE',
      title: 'Ô trống không có quân cờ',
      reason: 'Không có quân cờ nào tại vị trí xuất phát đã chọn.',
    };
  }

  if (piece.side !== currentTurn) {
    return {
      valid: false,
      errorCode: 'WRONG_TURN',
      title: 'Chưa đến lượt đi của phe này',
      reason: `Hiện đang là lượt đi của phe ${currentTurn === 'red' ? 'Đỏ' : 'Đen'}.`,
      highlightSquares: [from],
    };
  }

  const target = board[to.row][to.col];
  if (target && target.side === piece.side) {
    return {
      valid: false,
      errorCode: 'CAPTURE_OWN_PIECE',
      title: 'Không thể ăn quân cùng phe',
      reason: 'Vị trí đích đang có quân đồng minh đứng chiếm giữ.',
      highlightSquares: [to],
    };
  }

  const patternCheck = validatePiecePattern(board, from, to, piece);
  if (!patternCheck.valid) {
    return patternCheck;
  }

  // Simulate move to verify Flying General & Check safety
  const wasInCheck = isInCheck(board, currentTurn);
  const nextBoard = applyMove(board, from, to);

  const flyingPos = getFlyingGeneralPositions(nextBoard);
  if (flyingPos) {
    return {
      valid: false,
      errorCode: 'FLYING_GENERAL',
      title: 'Phạm luật Lộ mặt Tướng',
      reason:
        'Hai Tướng không được đứng đối mặt trực tiếp trên cùng một cột dọc mà không có quân nào cản ở giữa.',
      highlightSquares: [flyingPos[0], flyingPos[1]],
    };
  }

  const checkingAttackers = findCheckingPieces(nextBoard, currentTurn);
  if (checkingAttackers.length > 0) {
    const genPos = findGeneral(nextBoard, currentTurn);
    const highlights = genPos ? [genPos, ...checkingAttackers] : checkingAttackers;
    if (wasInCheck) {
      return {
        valid: false,
        errorCode: 'MUST_RESOLVE_CHECK',
        title: 'Chưa hóa giải thế Chiếu tướng',
        reason:
          'Tướng của bạn đang bị chiếu! Bạn bắt buộc phải đi nước hóa giải thế chiếu (chạy Tướng, cản đường chiếu hoặc ăn quân đang chiếu).',
        highlightSquares: highlights,
      };
    }
    return {
      valid: false,
      errorCode: 'SELF_CHECK',
      title: 'Nước đi tự đưa Tướng vào thế bị chiếu',
      reason:
        'Phạm luật: Nước đi này khiến Tướng của bạn bị quân đối phương chiếu ngay lập tức.',
      highlightSquares: highlights,
    };
  }

  return { valid: true };
}

/**
 * Generates all strictly legal destinations for a piece at `from`.
 */
export function getLegalMovesForPiece(
  board: BoardGrid,
  from: Position
): Position[] {
  const piece = board[from.row][from.col];
  if (!piece) return [];

  const candidates: Position[] = [];
  const { row, col } = from;

  switch (piece.type) {
    case 'general': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        candidates.push({ row: row + dr, col: col + dc });
      }
      break;
    }
    case 'advisor': {
      const dirs = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of dirs) {
        candidates.push({ row: row + dr, col: col + dc });
      }
      break;
    }
    case 'elephant': {
      const dirs = [
        [-2, -2],
        [-2, 2],
        [2, -2],
        [2, 2],
      ];
      for (const [dr, dc] of dirs) {
        candidates.push({ row: row + dr, col: col + dc });
      }
      break;
    }
    case 'horse': {
      const dirs = [
        [-2, -1],
        [-2, 1],
        [2, -1],
        [2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
      ];
      for (const [dr, dc] of dirs) {
        candidates.push({ row: row + dr, col: col + dc });
      }
      break;
    }
    case 'chariot':
    case 'cannon': {
      for (let r = 0; r < BOARD_ROWS; r++) {
        if (r !== row) candidates.push({ row: r, col });
      }
      for (let c = 0; c < BOARD_COLS; c++) {
        if (c !== col) candidates.push({ row, col: c });
      }
      break;
    }
    case 'soldier': {
      const f = piece.side === 'red' ? -1 : 1;
      candidates.push({ row: row + f, col });
      if (hasCrossedRiver(row, piece.side)) {
        candidates.push({ row, col: col - 1 });
        candidates.push({ row, col: col + 1 });
      }
      break;
    }
  }

  return candidates.filter(
    (to) => isInBounds(to) && validateMove(board, from, to, piece.side).valid
  );
}

export function getAllLegalMoves(board: BoardGrid, side: Side): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const piece = board[r][c];
      if (!piece || piece.side !== side) continue;
      const from = { row: r, col: c };
      const targets = getLegalMovesForPiece(board, from);
      for (const to of targets) {
        moves.push({
          from,
          to,
          piece,
          captured: board[to.row][to.col],
        });
      }
    }
  }
  return moves;
}

/**
 * Generates a compact canonical hash of board state + side to move for repetition checks.
 */
export function getBoardHash(board: BoardGrid, turn: Side): string {
  const codeMap: Record<PieceType, string> = {
    general: 'k',
    advisor: 'a',
    elephant: 'e',
    horse: 'h',
    chariot: 'r',
    cannon: 'c',
    soldier: 'p',
  };
  let out = turn === 'red' ? 'R:' : 'B:';
  for (let r = 0; r < BOARD_ROWS; r++) {
    let empty = 0;
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          out += empty.toString();
          empty = 0;
        }
        const ch = codeMap[p.type];
        out += p.side === 'red' ? ch.toUpperCase() : ch;
      }
    }
    if (empty > 0) out += empty.toString();
    if (r < BOARD_ROWS - 1) out += '/';
  }
  return out;
}

/**
 * Checks whether neither side has any attacking pieces left (Chariot, Cannon, Horse, Soldier).
 */
export function hasInsufficientMaterial(board: BoardGrid): boolean {
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (
        p.type === 'chariot' ||
        p.type === 'cannon' ||
        p.type === 'horse' ||
        p.type === 'soldier'
      ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Evaluates whether the game has reached checkmate, stalemate, or draw.
 */
export function evaluateGameStatus(
  board: BoardGrid,
  nextTurn: Side,
  hashHistory: string[],
  halfMovesWithoutCapture: number
): GameResult | null {
  const legalMoves = getAllLegalMoves(board, nextTurn);
  const sideLabel = nextTurn === 'red' ? 'Đỏ' : 'Đen';
  const winnerSide = oppositeSide(nextTurn);
  const winnerLabel = winnerSide === 'red' ? 'Đỏ' : 'Đen';

  if (legalMoves.length === 0) {
    if (isInCheck(board, nextTurn)) {
      return {
        winner: winnerSide,
        reason: 'CHECKMATE',
        headline: `Chiếu bí! Phe ${winnerLabel} chiến thắng`,
        detail: `Tướng phe ${sideLabel} bị chiếu và không còn nước đi hợp lệ nào để hóa giải.`,
      };
    }
    // In Xiangqi, Stalemate (Khốn bí) is a LOSS for the stalemated player
    return {
      winner: winnerSide,
      reason: 'STALEMATE',
      headline: `Khốn bí! Phe ${winnerLabel} chiến thắng`,
      detail: `Theo luật Cờ Tướng, phe ${sideLabel} hết nước đi hợp lệ sẽ bị xử thua.`,
    };
  }

  if (hasInsufficientMaterial(board)) {
    return {
      winner: 'draw',
      reason: 'DRAW_INSUFFICIENT_MATERIAL',
      headline: 'Hòa cờ — Không đủ lực lượng chiếu bí',
      detail: 'Cả hai bên đều không còn quân tấn công (Xe, Pháo, Mã hoặc Tốt).',
    };
  }

  if (halfMovesWithoutCapture >= 120) {
    return {
      winner: 'draw',
      reason: 'DRAW_60_MOVES',
      headline: 'Hòa cờ — Luật 60 nước không ăn quân',
      detail: 'Đã trải qua 60 nước liên tiếp (120 lượt đi) không có quân nào bị ăn.',
    };
  }

  const currentHash = getBoardHash(board, nextTurn);
  const occurrences = hashHistory.filter((h) => h === currentHash).length;
  if (occurrences >= 3) {
    return {
      winner: 'draw',
      reason: 'DRAW_REPETITION',
      headline: 'Hòa cờ — Lặp lại thế cờ 3 lần',
      detail: 'Cùng một hình cờ và lượt đi đã lặp lại 3 lần (bất biến).',
    };
  }

  return null;
}

/**
 * Formats a move in traditional Vietnamese Xiangqi notation (e.g., P2-5, M8.7, X9-8, B7.1).
 * Red files are numbered 1..9 from right to left (col 8 -> 1, col 0 -> 9).
 * Black files are numbered 1..9 from left to right (col 0 -> 1, col 8 -> 9).
 */
export function formatVietnameseNotation(
  boardBefore: BoardGrid,
  from: Position,
  to: Position
): string {
  const piece = boardBefore[from.row][from.col];
  if (!piece) return '';

  const label = PIECE_LABELS[piece.side][piece.type].short;
  const toFile = (col: number, side: Side) => (side === 'red' ? 9 - col : col + 1);
  const startFile = toFile(from.col, piece.side);
  const endFile = toFile(to.col, piece.side);

  // Check if another identical piece of the same side sits on the same column
  let prefix = `${label}${startFile}`;
  const sameColRows: number[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    const p = boardBefore[r][from.col];
    if (p && p.side === piece.side && p.type === piece.type) {
      sameColRows.push(r);
    }
  }
  if (sameColRows.length === 2 && piece.type !== 'advisor' && piece.type !== 'elephant') {
    const isFront =
      piece.side === 'red'
        ? from.row === Math.min(...sameColRows)
        : from.row === Math.max(...sameColRows);
    prefix = `${label}${isFront ? 't' : 's'}`;
  }

  const dr = to.row - from.row;
  const forwardDelta = piece.side === 'red' ? -dr : dr;

  if (dr === 0) {
    return `${prefix}-${endFile}`;
  }

  const symbol = forwardDelta > 0 ? '.' : '/';
  const isDiagonal =
    piece.type === 'horse' || piece.type === 'elephant' || piece.type === 'advisor';
  const targetNum = isDiagonal ? endFile : Math.abs(dr);

  return `${prefix}${symbol}${targetNum}`;
}

/**
 * Computes material points for both sides (excluding General).
 */
export function calculateMaterial(board: BoardGrid): {
  red: number;
  black: number;
  diff: number;
} {
  let red = 0;
  let black = 0;
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p || p.type === 'general') continue;
      const val = PIECE_MATERIAL_VALUE[p.type];
      if (p.side === 'red') red += val;
      else black += val;
    }
  }
  return { red, black, diff: red - black };
}

/**
 * Runs a comprehensive real-time integrity audit of all board invariants.
 */
export function auditBoardIntegrity(
  board: BoardGrid,
  turn: Side,
  hashHistory: string[]
): BoardAuditCheck[] {
  let redGenerals = 0;
  let blackGenerals = 0;
  let palaceViolation = false;
  let riverViolation = false;
  let soldierBackViolation = false;
  let redCount = 0;
  let blackCount = 0;

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.side === 'red') redCount++;
      else blackCount++;

      if (p.type === 'general') {
        if (p.side === 'red') redGenerals++;
        else blackGenerals++;
        if (!isInPalace({ row: r, col: c }, p.side)) palaceViolation = true;
      }
      if (p.type === 'advisor' && !isInPalace({ row: r, col: c }, p.side)) {
        palaceViolation = true;
      }
      if (p.type === 'elephant' && hasCrossedRiver(r, p.side)) {
        riverViolation = true;
      }
      if (p.type === 'soldier') {
        if (p.side === 'red' && r > 6) soldierBackViolation = true;
        if (p.side === 'black' && r < 3) soldierBackViolation = true;
      }
    }
  }

  const flying = isFlyingGeneral(board);
  const currentHash = getBoardHash(board, turn);
  const repCount = hashHistory.filter((h) => h === currentHash).length;
  const redInCheck = isInCheck(board, 'red');
  const blackInCheck = isInCheck(board, 'black');

  return [
    {
      id: 'generals',
      label: 'Tướng & Cửu cung',
      passed: redGenerals === 1 && blackGenerals === 1 && !palaceViolation,
      detail:
        redGenerals === 1 && blackGenerals === 1 && !palaceViolation
          ? 'Đủ 2 Tướng, tất cả Tướng và Sĩ nằm đúng Cửu cung.'
          : 'Phát hiện lỗi vị trí Tướng hoặc Sĩ ngoài Cửu cung.',
    },
    {
      id: 'flying-general',
      label: 'Luật Lộ mặt Tướng',
      passed: !flying,
      detail: flying
        ? 'Cảnh báo: Hai Tướng đang đối mặt trực tiếp không có quân cản!'
        : 'An toàn — Hai Tướng không đối mặt trực tiếp.',
    },
    {
      id: 'territory',
      label: 'Biên giới Sông & Tượng',
      passed: !riverViolation && !soldierBackViolation,
      detail:
        !riverViolation && !soldierBackViolation
          ? 'Tượng ở đúng sân nhà, Tốt đúng hướng tiến.'
          : 'Phát hiện Tượng qua sông hoặc Tốt sai vùng.',
    },
    {
      id: 'piece-count',
      label: 'Số lượng quân cờ',
      passed: redCount <= 16 && blackCount <= 16,
      detail: `Đỏ còn ${redCount}/16 quân · Đen còn ${blackCount}/16 quân.`,
    },
    {
      id: 'check-state',
      label: 'Trạng thái Chiếu tướng',
      passed: !redInCheck && !blackInCheck,
      detail: redInCheck
        ? 'Tướng Đỏ đang bị chiếu — bắt buộc hóa giải.'
        : blackInCheck
        ? 'Tướng Đen đang bị chiếu — bắt buộc hóa giải.'
        : 'Cả hai Tướng đều đang an toàn.',
    },
    {
      id: 'repetition',
      label: 'Kiểm soát lặp thế cờ',
      passed: repCount < 3,
      detail:
        repCount >= 3
          ? 'Thế cờ đã lặp lại 3 lần (luật bất biến).'
          : repCount === 2
          ? 'Thế cờ hiện tại đã lặp 2 lần (cảnh báo lặp lần 3).'
          : 'Chưa có dấu hiệu lặp thế cờ bất biến.',
    },
  ];
}
