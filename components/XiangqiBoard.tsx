'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { BOARD_COLS, BOARD_ROWS, PIECE_LABELS } from '@/lib/xiangqi/engine';
import { PIECE_EN_LABELS } from '@/lib/xiangqi/i18n';
import { BoardGrid, LabelStyle, Language, Position, Side } from '@/lib/xiangqi/types';

export interface ErrorVisualCue {
  id: number;
  shakePos?: Position;
  highlightSquares: Position[];
}

interface XiangqiBoardProps {
  board: BoardGrid;
  flipped: boolean;
  labelStyle: LabelStyle;
  language?: Language;
  selectedPos: Position | null;
  legalTargets: Position[];
  lastMove: { from: Position; to: Position } | null;
  hintMove: { from: Position; to: Position } | null;
  checkGeneralPos: Position | null;
  errorCue: ErrorVisualCue | null;
  interactive: boolean;
  onSquareClick: (pos: Position) => void;
}

const PAD_X = 46;
const PAD_Y = 42;
const STEP_X = 108;
const STEP_Y = 92;
const VIEW_W = 8 * STEP_X + PAD_X * 2; // 956
const VIEW_H = 9 * STEP_Y + PAD_Y * 2; // 912

function toDisplay(pos: Position, flipped: boolean): { dr: number; dc: number } {
  return flipped
    ? { dr: BOARD_ROWS - 1 - pos.row, dc: BOARD_COLS - 1 - pos.col }
    : { dr: pos.row, dc: pos.col };
}

function posKey(pos: Position): string {
  return `${pos.row}-${pos.col}`;
}

// Star-point L-corner marks (hoa thị) at Cannon and Soldier intersections
const STAR_POINTS: Array<{ r: number; c: number; left: boolean; right: boolean }> = [
  { r: 2, c: 1, left: true, right: true },
  { r: 2, c: 7, left: true, right: true },
  { r: 7, c: 1, left: true, right: true },
  { r: 7, c: 7, left: true, right: true },
  { r: 3, c: 0, left: false, right: true },
  { r: 3, c: 2, left: true, right: true },
  { r: 3, c: 4, left: true, right: true },
  { r: 3, c: 6, left: true, right: true },
  { r: 3, c: 8, left: true, right: false },
  { r: 6, c: 0, left: false, right: true },
  { r: 6, c: 2, left: true, right: true },
  { r: 6, c: 4, left: true, right: true },
  { r: 6, c: 6, left: true, right: true },
  { r: 6, c: 8, left: true, right: false },
];

function renderStarMark(
  cx: number,
  cy: number,
  drawLeft: boolean,
  drawRight: boolean,
  key: string
) {
  const gap = 8;
  const len = 14;
  const paths: string[] = [];

  if (drawLeft) {
    // Top-left
    paths.push(`M ${cx - gap - len} ${cy - gap} H ${cx - gap} V ${cy - gap - len}`);
    // Bottom-left
    paths.push(`M ${cx - gap - len} ${cy + gap} H ${cx - gap} V ${cy + gap + len}`);
  }
  if (drawRight) {
    // Top-right
    paths.push(`M ${cx + gap + len} ${cy - gap} H ${cx + gap} V ${cy - gap - len}`);
    // Bottom-right
    paths.push(`M ${cx + gap + len} ${cy + gap} H ${cx + gap} V ${cy + gap + len}`);
  }

  return (
    <path
      key={key}
      d={paths.join(' ')}
      fill="none"
      stroke="#4E341F"
      strokeWidth="2.2"
      strokeLinecap="square"
    />
  );
}

function XiangqiBoard({
  board,
  flipped,
  labelStyle,
  language = 'vi',
  selectedPos,
  legalTargets,
  lastMove,
  hintMove,
  checkGeneralPos,
  errorCue,
  interactive,
  onSquareClick,
}: XiangqiBoardProps) {
  const legalSet = useMemo(
    () => new Set(legalTargets.map(posKey)),
    [legalTargets]
  );

  const errorHighlightSet = useMemo(
    () => new Set((errorCue?.highlightSquares ?? []).map(posKey)),
    [errorCue]
  );

  const pieces = useMemo(() => {
    const list: Array<{
      id: string;
      side: Side;
      type: NonNullable<BoardGrid[number][number]>['type'];
      pos: Position;
    }> = [];
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const p = board[r][c];
        if (p) {
          list.push({ id: p.id, side: p.side, type: p.type, pos: { row: r, col: c } });
        }
      }
    }
    return list;
  }, [board]);

  const topFileNums = flipped
    ? ['9', '8', '7', '6', '5', '4', '3', '2', '1']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const bottomFileNums = flipped
    ? ['1', '2', '3', '4', '5', '6', '7', '8', '9']
    : ['9', '8', '7', '6', '5', '4', '3', '2', '1'];

  return (
    <div className="relative w-full mx-auto select-none">
      {/* Rosewood outer frame with gold inlay */}
      <div
        className="relative rounded-xl p-1 sm:p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.75),0_0_0_2px_#c9993f,0_0_0_4px_#2a0f08]"
        style={{
          containerType: 'inline-size',
          background:
            'linear-gradient(135deg, #6b3517 0%, #4a210c 40%, #5c2b10 60%, #3a1806 100%)',
        }}
      >
        <div
          className="relative w-full overflow-hidden rounded-md ring-2 ring-[#e0b45a]/70 shadow-[inset_0_0_30px_rgba(90,50,10,0.45)]"
          style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}
        >
          {/* SVG Wooden Board Grid */}
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="block w-full h-full"
            aria-label="Bàn cờ tướng 9 cột 10 hàng"
          >
            <defs>
              <linearGradient id="mapleWood" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EAD0A3" />
                <stop offset="50%" stopColor="#DFBC84" />
                <stop offset="100%" stopColor="#D3A96B" />
              </linearGradient>
              <pattern
                id="woodGrain"
                width="120"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 8 Q 30 4, 60 9 T 120 8 M0 19 Q 40 22, 80 17 T 120 20"
                  fill="none"
                  stroke="#9C6E3B"
                  strokeOpacity="0.09"
                  strokeWidth="1.2"
                />
              </pattern>
            </defs>

            {/* Wood base */}
            <rect width={VIEW_W} height={VIEW_H} fill="url(#mapleWood)" />
            <rect width={VIEW_W} height={VIEW_H} fill="url(#woodGrain)" />

            {/* Subtle outer decorative double frame */}
            <rect
              x={PAD_X - 10}
              y={PAD_Y - 10}
              width={8 * STEP_X + 20}
              height={9 * STEP_Y + 20}
              fill="none"
              stroke="#3F2816"
              strokeWidth="4"
            />
            <rect
              x={PAD_X}
              y={PAD_Y}
              width={8 * STEP_X}
              height={9 * STEP_Y}
              fill="none"
              stroke="#4A301B"
              strokeWidth="2.4"
            />

            {/* File numbers along top & bottom margins */}
            {topFileNums.map((num, idx) => (
              <text
                key={`top-${idx}`}
                x={PAD_X + idx * STEP_X}
                y={23}
                textAnchor="middle"
                fontSize="17"
                fontWeight="600"
                fill="#5A3A20"
                fillOpacity="0.65"
                className="font-mono"
              >
                {num}
              </text>
            ))}
            {bottomFileNums.map((num, idx) => (
              <text
                key={`bot-${idx}`}
                x={PAD_X + idx * STEP_X}
                y={VIEW_H - 9}
                textAnchor="middle"
                fontSize="17"
                fontWeight="600"
                fill="#5A3A20"
                fillOpacity="0.65"
                className="font-mono"
              >
                {num}
              </text>
            ))}

            {/* Horizontal rank lines (rows 1..8) */}
            {Array.from({ length: 8 }, (_, i) => {
              const r = i + 1;
              const y = PAD_Y + r * STEP_Y;
              return (
                <line
                  key={`h-${r}`}
                  x1={PAD_X}
                  y1={y}
                  x2={PAD_X + 8 * STEP_X}
                  y2={y}
                  stroke="#4A301B"
                  strokeWidth="2"
                />
              );
            })}

            {/* Vertical file lines (split at River between row 4 and row 5) */}
            {Array.from({ length: 7 }, (_, i) => {
              const c = i + 1;
              const x = PAD_X + c * STEP_X;
              return (
                <g key={`v-${c}`}>
                  <line
                    x1={x}
                    y1={PAD_Y}
                    x2={x}
                    y2={PAD_Y + 4 * STEP_Y}
                    stroke="#4A301B"
                    strokeWidth="2"
                  />
                  <line
                    x1={x}
                    y1={PAD_Y + 5 * STEP_Y}
                    x2={x}
                    y2={PAD_Y + 9 * STEP_Y}
                    stroke="#4A301B"
                    strokeWidth="2"
                  />
                </g>
              );
            })}

            {/* Palace Diagonals (Top & Bottom) */}
            <g stroke="#4A301B" strokeWidth="2">
              <line
                x1={PAD_X + 3 * STEP_X}
                y1={PAD_Y}
                x2={PAD_X + 5 * STEP_X}
                y2={PAD_Y + 2 * STEP_Y}
              />
              <line
                x1={PAD_X + 5 * STEP_X}
                y1={PAD_Y}
                x2={PAD_X + 3 * STEP_X}
                y2={PAD_Y + 2 * STEP_Y}
              />
              <line
                x1={PAD_X + 3 * STEP_X}
                y1={PAD_Y + 7 * STEP_Y}
                x2={PAD_X + 5 * STEP_X}
                y2={PAD_Y + 9 * STEP_Y}
              />
              <line
                x1={PAD_X + 5 * STEP_X}
                y1={PAD_Y + 7 * STEP_Y}
                x2={PAD_X + 3 * STEP_X}
                y2={PAD_Y + 9 * STEP_Y}
              />
            </g>

            {/* River band subtle tint & calligraphy */}
            <rect
              x={PAD_X + 1}
              y={PAD_Y + 4 * STEP_Y + 1}
              width={8 * STEP_X - 2}
              height={STEP_Y - 2}
              fill="#C79F64"
              fillOpacity="0.16"
            />
            <text
              x={PAD_X + 2.1 * STEP_X}
              y={PAD_Y + 4.5 * STEP_Y + 14}
              textAnchor="middle"
              fontSize="42"
              fontWeight="700"
              fill="#4E331D"
              fillOpacity="0.7"
              letterSpacing="12"
              style={{ fontFamily: 'var(--font-hanzi), serif' }}
            >
              {flipped ? '漢界' : '楚河'}
            </text>
            <text
              x={PAD_X + 5.9 * STEP_X}
              y={PAD_Y + 4.5 * STEP_Y + 14}
              textAnchor="middle"
              fontSize="42"
              fontWeight="700"
              fill="#4E331D"
              fillOpacity="0.7"
              letterSpacing="12"
              style={{ fontFamily: 'var(--font-hanzi), serif' }}
            >
              {flipped ? '楚河' : '漢界'}
            </text>

            {/* Star-point corner marks */}
            {STAR_POINTS.map((sp) => {
              const cx = PAD_X + sp.c * STEP_X;
              const cy = PAD_Y + sp.r * STEP_Y;
              return renderStarMark(cx, cy, sp.left, sp.right, `sp-${sp.r}-${sp.c}`);
            })}

            {/* Hint arrow overlay */}
            {hintMove && (() => {
              const dFrom = toDisplay(hintMove.from, flipped);
              const dTo = toDisplay(hintMove.to, flipped);
              const x1 = PAD_X + dFrom.dc * STEP_X;
              const y1 = PAD_Y + dFrom.dr * STEP_Y;
              const x2 = PAD_X + dTo.dc * STEP_X;
              const y2 = PAD_Y + dTo.dr * STEP_Y;
              return (
                <g opacity="0.92">
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#D97706"
                    strokeWidth="6"
                    strokeDasharray="10 8"
                    strokeLinecap="round"
                  />
                  <circle cx={x1} cy={y1} r="14" fill="#D97706" fillOpacity="0.35" />
                  <circle
                    cx={x2}
                    cy={y2}
                    r="22"
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="4"
                  />
                </g>
              );
            })()}
          </svg>

          {/* Interactive 9x10 Intersection Layer (for empty targets, last move, error highlights) */}
          <div className="absolute inset-0">
            {Array.from({ length: BOARD_ROWS }, (_, row) =>
              Array.from({ length: BOARD_COLS }, (_, col) => {
                const pos = { row, col };
                const key = posKey(pos);
                const { dr, dc } = toDisplay(pos, flipped);
                const leftPct = ((PAD_X + dc * STEP_X) / VIEW_W) * 100;
                const topPct = ((PAD_Y + dr * STEP_Y) / VIEW_H) * 100;

                const isLegal = legalSet.has(key);
                const hasPiece = board[row][col] !== null;
                const isLastFrom =
                  lastMove &&
                  lastMove.from.row === row &&
                  lastMove.from.col === col;
                const isLastTo =
                  lastMove &&
                  lastMove.to.row === row &&
                  lastMove.to.col === col;
                const isErrorSquare = errorHighlightSet.has(key);

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!interactive}
                    onClick={() => onSquareClick(pos)}
                    aria-label={`Giao điểm hàng ${row + 1} cột ${col + 1}`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[10.2%] aspect-square rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                      interactive ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {/* Last move origin ring */}
                    {isLastFrom && !hasPiece && (
                      <span className="w-[34%] h-[34%] rounded-full border-2 border-[#B45309]/80 bg-[#D97706]/25 pointer-events-none" />
                    )}

                    {/* Last move destination corner marker */}
                    {isLastTo && (
                      <span className="absolute inset-[-4%] rounded-lg border-2 border-[#B45309]/70 pointer-events-none" />
                    )}

                    {/* Quiet legal move marker */}
                    {isLegal && !hasPiece && (
                      <span className="w-[28%] h-[28%] rounded-full bg-[#1f7a35]/85 ring-[3px] ring-[#e9ffd8]/50 shadow-[0_0_8px_rgba(31,122,53,0.7)] pointer-events-none" />
                    )}

                    {/* Capture legal move target bracket */}
                    {isLegal && hasPiece && (
                      <span className="absolute inset-[-5%] rounded-full border-[3px] border-[#DC2626] ring-2 ring-[#FEF2F2]/60 z-20 pointer-events-none" />
                    )}

                    {/* Error diagnostic highlight square (e.g. blocked horse leg, elephant eye, facing general) */}
                    {isErrorSquare && (
                      <motion.span
                        key={`err-${errorCue?.id}-${key}`}
                        initial={{ opacity: 0, scale: 0.75 }}
                        animate={{
                          opacity: [0.95, 0.35, 0.95, 0.35, 0],
                          scale: [1, 1.12, 1, 1.1, 1],
                        }}
                        transition={{ duration: 1.9, ease: 'easeOut' }}
                        className="absolute inset-[-8%] rounded-full border-[3.5px] border-[#EF4444] bg-[#EF4444]/20 z-30 pointer-events-none"
                      />
                    )}
                  </button>
                );
              })
            )}

            {/* Animated Carved Wooden Pieces Layer */}
            {pieces.map(({ id, side, type, pos }) => {
              const { dr, dc } = toDisplay(pos, flipped);
              const leftPct = ((PAD_X + dc * STEP_X) / VIEW_W) * 100;
              const topPct = ((PAD_Y + dr * STEP_Y) / VIEW_H) * 100;

              const isSelected =
                selectedPos?.row === pos.row && selectedPos?.col === pos.col;
              const isCheckedGeneral =
                checkGeneralPos?.row === pos.row &&
                checkGeneralPos?.col === pos.col;
              const isShaking =
                errorCue?.shakePos?.row === pos.row &&
                errorCue?.shakePos?.col === pos.col;

              const labelInfo = PIECE_LABELS[side][type];
              const isRed = side === 'red';

              return (
                <motion.button
                  key={id}
                  type="button"
                  disabled={!interactive}
                  onClick={() => onSquareClick(pos)}
                  aria-label={`${labelInfo.viet} phe ${isRed ? 'Đỏ' : 'Đen'} tại hàng ${pos.row + 1} cột ${pos.col + 1}`}
                  initial={false}
                  animate={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                  }}
                  transition={{
                    left: { duration: 0.17, ease: [0.16, 1, 0.3, 1] },
                    top: { duration: 0.17, ease: [0.16, 1, 0.3, 1] },
                  }}
                  style={{
                    x: '-50%',
                    y: '-50%',
                  }}
                  className={`absolute w-[9.1%] aspect-square rounded-full flex items-center justify-center z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                    interactive ? 'cursor-pointer' : 'cursor-default'
                  } ${isSelected ? 'z-20' : ''}`}
                >
                  {/* Check danger halo */}
                  {isCheckedGeneral && (
                    <span className="absolute inset-[-10%] rounded-full border-[3px] border-[#DC2626] bg-[#DC2626]/20 animate-ping pointer-events-none" />
                  )}

                  {/* Selected golden aura */}
                  {isSelected && (
                    <span className="absolute inset-[-8%] rounded-full border-[3px] border-[#ffd76a] shadow-[0_0_18px_rgba(255,200,80,0.85)] animate-pulse pointer-events-none" />
                  )}

                  {/* Carved Ivory / Boxwood Disc with compositor-only scale & error shake */}
                  <motion.span
                    key={isShaking ? `shake-${errorCue?.id}` : 'idle'}
                    animate={{
                      scale: isSelected ? 1.08 : 1,
                      y: isSelected ? -4 : 0,
                      x: isShaking ? [0, -6, 6, -4, 4, 0] : 0,
                    }}
                    transition={{
                      scale: { duration: 0.14 },
                      x: { duration: 0.28 },
                    }}
                    className={`relative w-full h-full rounded-full flex flex-col items-center justify-center ${
                      isSelected
                        ? 'shadow-[0_8px_0_#6b4318,0_14px_18px_rgba(0,0,0,0.55),inset_0_2px_2px_rgba(255,255,255,0.8)]'
                        : 'shadow-[0_4px_0_#6b4318,0_6px_8px_rgba(0,0,0,0.55),inset_0_2px_2px_rgba(255,255,255,0.75)]'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle at 35% 28%, #fff4d8 0%, #f0d6a0 45%, #d2a764 80%, #b0813e 100%)',
                    }}
                  >
                    {/* Inner engraved ring */}
                    <span
                      className={`absolute inset-[9%] rounded-full border-[2px] pointer-events-none ${
                        isRed ? 'border-[#b3261b]/80' : 'border-[#2a1d14]/80'
                      }`}
                    />

                    {/* Hanzi glyph */}
                    <span
                      className={`leading-none font-bold select-none ${
                        labelStyle === 'bilingual'
                          ? 'text-[3.7cqw] -mt-0.5'
                          : 'text-[4.8cqw]'
                      } ${isRed ? 'text-[#b3261b]' : 'text-[#1f150e]'}`}
                      style={{
                        fontFamily: 'var(--font-hanzi), serif',
                        textShadow: '0 1px 0 rgba(255,255,255,0.55)',
                      }}
                    >
                      {labelInfo.hanzi}
                    </span>

                    {/* Optional Vietnamese / English sub-label */}
                    {labelStyle === 'bilingual' && (
                      <span
                        className={`text-[1.45cqw] font-semibold leading-none mt-0.5 tracking-tight ${
                          isRed ? 'text-[#991B1B]' : 'text-[#292524]'
                        }`}
                      >
                        {language === 'en' ? PIECE_EN_LABELS[type] : labelInfo.viet}
                      </span>
                    )}
                  </motion.span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(XiangqiBoard);
