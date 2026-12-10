import assert from 'node:assert/strict';
import { validateMove } from '../lib/xiangqi/engine';
import { normalizeMoves, replayOnlineMoves } from '../lib/xiangqi/online-replay';
import { OnlineMovePayload } from '../lib/xiangqi/types';

// 1. Initial board replay with empty moves
const empty = replayOnlineMoves([]);
assert.equal(empty.turn, 'red', 'Red moves first');
assert.equal(empty.moveHistory.length, 0);
assert.equal(empty.capturedByRed.length, 0);
assert.equal(empty.capturedByBlack.length, 0);
assert.equal(empty.endStatus, null);

// 2. Standard opening: Red Cannon 2 -> 5 (7,7 -> 7,4), Black Horse 8 -> 7 (0,7 -> 2,6)
const moves: OnlineMovePayload[] = [
  { from: { row: 7, col: 7 }, to: { row: 7, col: 4 }, side: 'red', at: 1000 },
  { from: { row: 0, col: 7 }, to: { row: 2, col: 6 }, side: 'black', at: 2000 },
];

// Validate each move sequentially just like /api/online/rooms/[code]/move
const step0 = replayOnlineMoves([]);
const v1 = validateMove(step0.board, moves[0].from, moves[0].to, 'red');
assert.equal(v1.valid, true, 'Red central cannon should be valid');

const step1 = replayOnlineMoves([moves[0]]);
assert.equal(step1.turn, 'black');
const v2 = validateMove(step1.board, moves[1].from, moves[1].to, 'black');
assert.equal(v2.valid, true, 'Black horse jump should be valid');

// 3. Reject illegal move (wrong turn or blocked piece)
const illegalWrongTurn = validateMove(step1.board, { row: 9, col: 0 }, { row: 8, col: 0 }, 'red');
assert.equal(illegalWrongTurn.valid, true, 'Engine validates piece move for given side');
assert.notEqual(step1.turn, 'red', 'Server turn check blocks Red moving on Black turn');

const illegalCannonJump = validateMove(
  step1.board,
  { row: 2, col: 1 },
  { row: 2, col: 7 },
  'black'
);
assert.equal(illegalCannonJump.valid, false, 'Black cannon cannot capture own cannon');

// 4. Normalize Firebase object-keyed moves (RTDB serialization format)
const rtdbObjectFormat: Record<string, OnlineMovePayload> = {
  '0': moves[0],
  '1': moves[1],
};
const normalized = normalizeMoves(rtdbObjectFormat);
assert.equal(normalized.length, 2);
const replayedObj = replayOnlineMoves(rtdbObjectFormat);
assert.equal(replayedObj.turn, 'red');
assert.equal(replayedObj.moveHistory.length, 2);
assert.equal(replayedObj.board[7][4]?.type, 'cannon');
assert.equal(replayedObj.board[2][6]?.type, 'horse');

// 5. Undo simulation: pop last move restores exact prior state
const afterUndo = replayOnlineMoves(moves.slice(0, 1));
assert.equal(afterUndo.turn, 'black');
assert.equal(afterUndo.moveHistory.length, 1);
assert.equal(afterUndo.board[2][6], null);
assert.equal(afterUndo.board[0][7]?.type, 'horse');

console.log('ALL ONLINE REPLAY & VALIDATION TESTS PASSED!');
