'use client';

import React from 'react';
import { PIECE_LABELS } from '@/lib/xiangqi/engine';
import { PieceType, Side } from '@/lib/xiangqi/types';

interface PieceDiscProps {
  side: Side;
  type: PieceType;
  /** Size in pixels */
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

/**
 * Standalone carved wooden xiangqi piece (used in menus, player plates,
 * captured-piece trays). Board pieces use the same visual language.
 */
export default function PieceDisc({
  side,
  type,
  size = 40,
  className = '',
  style,
  title,
}: PieceDiscProps) {
  const label = PIECE_LABELS[side][type];
  const isRed = side === 'red';
  return (
    <span
      title={title ?? label.viet}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${className}`}
      style={{
        width: size,
        height: size,
        background:
          'radial-gradient(circle at 35% 28%, #fff4d8 0%, #f0d6a0 45%, #d2a764 80%, #b0813e 100%)',
        boxShadow: `0 ${Math.max(2, size * 0.08)}px 0 #6b4318, 0 ${Math.max(
          3,
          size * 0.14
        )}px ${Math.max(4, size * 0.22)}px rgba(0,0,0,0.55), inset 0 2px 2px rgba(255,255,255,0.7)`,
        ...style,
      }}
    >
      <span
        className="absolute rounded-full pointer-events-none"
        style={{
          inset: '9%',
          border: `${Math.max(1, size * 0.035)}px solid ${isRed ? '#b3261b' : '#2a1d14'}`,
          opacity: 0.85,
        }}
      />
      <span
        className="relative font-bold leading-none"
        style={{
          fontFamily: 'var(--font-hanzi), serif',
          fontSize: size * 0.52,
          color: isRed ? '#b3261b' : '#1f150e',
          textShadow: '0 1px 0 rgba(255,255,255,0.55)',
        }}
      >
        {label.hanzi}
      </span>
    </span>
  );
}
