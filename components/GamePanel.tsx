'use client';

import React, { useEffect, useRef } from 'react';
import {
  Flag,
  Handshake,
  Lightbulb,
  Pause,
  Play,
  RefreshCw,
  StepForward,
  Undo2,
} from 'lucide-react';
import { STRINGS } from '@/lib/xiangqi/i18n';
import { AiMatchSpeed, GameMode, Language, MoveRecord } from '@/lib/xiangqi/types';

interface GamePanelProps {
  mode: GameMode;
  aiSpeed: AiMatchSpeed;
  isPaused: boolean;
  isAIThinking: boolean;
  isGameOver: boolean;
  moveHistory: MoveRecord[];
  canUndo: boolean;
  language: Language;
  onUndo: () => void;
  onHint: () => void;
  onOfferDraw?: () => void;
  onFlipBoard: () => void;
  onResign: () => void;
  hasPendingAction?: boolean;
  onChangeAiSpeed: (speed: AiMatchSpeed) => void;
  onTogglePause: () => void;
  onStepAIMove: () => void;
}

const SPEED_LABELS: Record<AiMatchSpeed, string> = {
  slow: 'Chậm',
  normal: 'Vừa',
  fast: 'Nhanh',
};

function RoundButton({
  label,
  icon,
  onClick,
  disabled,
  tone,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'red' | 'gold';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-tone={tone}
      className="btn-round"
    >
      <span className="btn-round-face">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function GamePanel({
  mode,
  aiSpeed,
  isPaused,
  isAIThinking,
  isGameOver,
  moveHistory,
  canUndo,
  language,
  onUndo,
  onHint,
  onOfferDraw,
  onFlipBoard,
  onResign,
  hasPendingAction = false,
  onChangeAiSpeed,
  onTogglePause,
  onStepAIMove,
}: GamePanelProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const t = STRINGS[language];
  const speedLabels: Record<AiMatchSpeed, string> = {
    slow: t.speedSlow,
    normal: t.speedNormal,
    fast: t.speedFast,
  };

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [moveHistory.length]);

  const movePairs: Array<{ n: number; red?: MoveRecord; black?: MoveRecord }> = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    movePairs.push({ n: i / 2 + 1, red: moveHistory[i], black: moveHistory[i + 1] });
  }
  const lastIdx = moveHistory.length - 1;

  const renderMove = (m: MoveRecord | undefined, idx: number) => {
    if (!m) return <span className="text-[#3d2410]/30">…</span>;
    const isLast = idx === lastIdx;
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${
          isLast ? 'bg-[#b3261b] text-[#fff3e0]' : m.side === 'red' ? 'text-[#a3200f]' : 'text-[#2a1a0c]'
        }`}
      >
        {m.notation}
        {m.gaveCheck && (
          <span
            className={`text-[10px] font-bold ${isLast ? 'text-[#ffe08a]' : 'text-[#c2410c]'}`}
            style={{ fontFamily: 'var(--font-hanzi), serif' }}
          >
            將
          </span>
        )}
      </span>
    );
  };

  return (
    <aside className="panel-lacquer w-full lg:h-full flex flex-col p-3 gap-3 overflow-hidden">
      {/* Action buttons */}
      {mode === 'aivai' ? (
        <div className="space-y-3 shrink-0">
          <div className="grid grid-cols-4 gap-1">
            <RoundButton
              label={isPaused ? t.resume : t.pause}
              icon={isPaused ? <Play className="w-5 h-5 fill-current" /> : <Pause className="w-5 h-5" />}
              onClick={onTogglePause}
              disabled={isGameOver}
              tone="red"
            />
            <RoundButton
              label={t.stepMove}
              icon={<StepForward className="w-5 h-5" />}
              onClick={onStepAIMove}
              disabled={isGameOver || !isPaused}
            />
            <RoundButton
              label={t.undoShort}
              icon={<Undo2 className="w-5 h-5" />}
              onClick={onUndo}
              disabled={!canUndo}
            />
            <RoundButton
              label={t.flipBoard}
              icon={<RefreshCw className="w-5 h-5" />}
              onClick={onFlipBoard}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#f0c25a] whitespace-nowrap">{t.speed}</span>
            <div className="grid grid-cols-3 gap-1.5 flex-1">
              {(['slow', 'normal', 'fast'] as AiMatchSpeed[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  data-active={aiSpeed === s}
                  onClick={() => onChangeAiSpeed(s)}
                  className="chip !py-1.5 !text-xs"
                >
                  {speedLabels[s]}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : mode === 'online' ? (
        <div className="grid grid-cols-4 gap-1 shrink-0">
          <RoundButton
            label={t.online.requestUndo}
            icon={<Undo2 className="w-5 h-5" />}
            onClick={onUndo}
            disabled={!canUndo || isGameOver || hasPendingAction}
          />
          <RoundButton
            label={t.online.offerDraw}
            icon={<Handshake className="w-5 h-5" />}
            onClick={() => onOfferDraw?.()}
            disabled={isGameOver || hasPendingAction}
            tone="gold"
          />
          <RoundButton
            label={t.flipBoard}
            icon={<RefreshCw className="w-5 h-5" />}
            onClick={onFlipBoard}
          />
          <RoundButton
            label={t.resign}
            icon={<Flag className="w-5 h-5" />}
            onClick={onResign}
            disabled={isGameOver}
            tone="red"
          />
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-1 shrink-0">
          <RoundButton
            label={t.undo}
            icon={<Undo2 className="w-5 h-5" />}
            onClick={onUndo}
            disabled={!canUndo || isAIThinking}
          />
          <RoundButton
            label={t.hint}
            icon={<Lightbulb className="w-5 h-5" />}
            onClick={onHint}
            disabled={isGameOver || isAIThinking}
            tone="gold"
          />
          <RoundButton
            label={t.flipBoard}
            icon={<RefreshCw className="w-5 h-5" />}
            onClick={onFlipBoard}
          />
          <RoundButton
            label={t.resign}
            icon={<Flag className="w-5 h-5" />}
            onClick={onResign}
            disabled={isGameOver}
            tone="red"
          />
        </div>
      )}

      {/* Move record scroll */}
      <div className="flex-1 min-h-[260px] lg:min-h-0 flex flex-col px-1.5">
        <div className="scroll-rod mx-1" />
        <div className="parchment flex-1 min-h-0 flex flex-col mx-2.5">
          <div className="px-4 pt-3 pb-2 text-center border-b border-[#7a4a1a]/25">
            <p
              className="text-lg font-bold leading-none text-[#7a1a0c]"
              style={{ fontFamily: 'var(--font-hanzi), serif' }}
            >
              棋譜
            </p>
            <p className="mt-1 text-[11px] font-bold tracking-[0.2em] text-[#7a4a1a]">
              {t.moveLog} · {t.movesCount(moveHistory.length)}
            </p>
          </div>
          <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto xiangqi-scroll px-3 py-2">
            {movePairs.length === 0 ? (
              <p className="py-10 text-center text-sm italic text-[#7a4a1a]/70">
                {t.noMovesYet}
              </p>
            ) : (
              <table className="w-full text-sm font-bold">
                <tbody>
                  {movePairs.map((p) => (
                    <tr key={p.n} className="border-b border-dashed border-[#7a4a1a]/20 last:border-0">
                      <td className="py-1 w-8 text-[#7a4a1a]/60 font-mono text-xs">{p.n}.</td>
                      <td className="py-1">{renderMove(p.red, (p.n - 1) * 2)}</td>
                      <td className="py-1">{renderMove(p.black, (p.n - 1) * 2 + 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div className="scroll-rod mx-1" />
      </div>
    </aside>
  );
}

export default React.memo(GamePanel);
