'use client';

import React from 'react';
import { Star } from 'lucide-react';
import { STRINGS } from '@/lib/xiangqi/i18n';
import { Language, Piece, Side } from '@/lib/xiangqi/types';
import PieceDisc from './PieceDisc';

interface PlayerPlateProps {
  side: Side;
  name: string;
  /** 0 = no stars (human), 1..3 = AI level */
  stars?: number;
  isActive: boolean;
  isThinking: boolean;
  captured: Piece[];
  materialLead: number;
  seconds: number;
  language: Language;
  /** Online presence indicator: undefined = offline/local mode, true = online, false = disconnected */
  onlineStatus?: boolean;
  /** Highlight clock in red when countdown is low (< 30s) */
  isCountdown?: boolean;
  className?: string;
}

function formatClock(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PlayerPlate({
  side,
  name,
  stars = 0,
  isActive,
  isThinking,
  captured,
  materialLead,
  seconds,
  language,
  onlineStatus,
  isCountdown = false,
  className = '',
}: PlayerPlateProps) {
  const isRed = side === 'red';
  const t = STRINGS[language];
  const isLowTime = isCountdown && seconds <= 30;

  return (
    <div
      className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border-2 transition-colors ${
        isActive
          ? 'border-[#f0c25a] bg-gradient-to-r from-[#5a1e10] to-[#3a130a]'
          : 'border-[#c9993f]/30 bg-gradient-to-r from-[#3a150c]/80 to-[#2a0e07]/80'
      } ${className}`}
    >
      {/* Avatar */}
      <div className={`rounded-full ${isActive ? 'turn-glow' : ''}`}>
        <PieceDisc side={side} type="general" size={34} />
      </div>

      {/* Name + captured tray */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`font-bold text-[15px] truncate ${
              isRed ? 'text-[#ffb4a6]' : 'text-[#f1e4c9]'
            }`}
          >
            {name}
          </span>
          {onlineStatus !== undefined && (
            <span
              title={onlineStatus ? t.online.connected : t.online.disconnected}
              className={`w-2 h-2 rounded-full shrink-0 ${
                onlineStatus
                  ? 'bg-[#4ade80] shadow-[0_0_6px_rgba(74,222,128,0.8)]'
                  : 'bg-[#f87171] animate-pulse'
              }`}
            />
          )}
          {stars > 0 && (
            <span className="inline-flex text-[#f0c25a]">
              {Array.from({ length: stars }, (_, i) => (
                <Star key={i} className="w-3 h-3 fill-current" />
              ))}
            </span>
          )}
          {isThinking && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#f0c25a]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f0c25a] animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#f0c25a] animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#f0c25a] animate-bounce" />
            </span>
          )}
        </div>
        <div className="mt-0.5 h-[20px] flex items-center">
          {captured.length === 0 ? (
            <span className="text-[11px] text-[#d9b98a]/50">{t.noCaptures}</span>
          ) : (
            <div className="flex items-center -space-x-1.5">
              {captured.map((p) => (
                <PieceDisc key={p.id} side={p.side} type={p.type} size={20} />
              ))}
              {materialLead > 0 && (
                <span className="!ml-2 text-[11px] font-bold text-[#7ee08a]">
                  +{materialLead}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clock */}
      <div
        className={`px-2.5 py-1 rounded-md font-mono text-base font-bold tabular-nums border ${
          isLowTime && isActive
            ? 'bg-[#b3261b] text-[#fff3e0] border-[#ff9b8f] animate-pulse shadow-[0_0_12px_rgba(226,74,58,0.65)]'
            : isActive
            ? 'bg-[#f6e3b4] text-[#4a2006] border-[#fff0c0] shadow-[0_0_12px_rgba(240,194,90,0.5)]'
            : 'bg-black/30 text-[#d9b98a]/70 border-[#c9993f]/25'
        }`}
      >
        {formatClock(seconds)}
      </div>
    </div>
  );
}
