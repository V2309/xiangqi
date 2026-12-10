'use client';

import React, { useState } from 'react';
import { ChevronLeft, Globe, Star, Volume2, VolumeX } from 'lucide-react';
import { STRINGS } from '@/lib/xiangqi/i18n';
import { Difficulty, GameMode, LabelStyle, Language, Side } from '@/lib/xiangqi/types';
import OnlineLobbyPanel from './OnlineLobbyPanel';
import PieceDisc from './PieceDisc';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: Difficulty;
  redDifficulty: Difficulty;
  blackDifficulty: Difficulty;
  playerSide: Side;
  labelStyle: LabelStyle;
  language: Language;
  soundEnabled: boolean;
  onToggleLanguage: () => void;
  onToggleSound: () => void;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (difficulty: Difficulty) => void;
  onRedDifficultyChange: (difficulty: Difficulty) => void;
  onBlackDifficultyChange: (difficulty: Difficulty) => void;
  onPlayerSideChange: (side: Side) => void;
  onLabelStyleChange: (style: LabelStyle) => void;
  onStartGame: () => void;
  onEnterOnlineRoom: (code: string) => void;
}

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const STARS_COUNT: Record<Difficulty, number> = { easy: 1, normal: 2, hard: 3 };

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[0, 1, 2].map((i) => (
        <Star key={i} className={`w-3.5 h-3.5 ${i < n ? 'fill-current' : 'opacity-30'}`} />
      ))}
    </span>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-2.5">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#c9993f]/70" />
      <span className="text-xs font-bold tracking-[0.2em] uppercase text-[#f0c25a]">
        {children}
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#c9993f]/70" />
    </div>
  );
}

function LevelPicker({
  value,
  language,
  onChange,
}: {
  value: Difficulty;
  language: Language;
  onChange: (d: Difficulty) => void;
}) {
  const t = STRINGS[language];
  return (
    <div className="grid grid-cols-3 gap-2">
      {LEVELS.map((lvl) => (
        <button
          key={lvl}
          type="button"
          data-active={value === lvl}
          onClick={() => onChange(lvl)}
          className="chip flex flex-col items-center gap-1"
        >
          <Stars n={STARS_COUNT[lvl]} />
          <span>{t.difficulty[lvl].label}</span>
        </button>
      ))}
    </div>
  );
}

export default function TitleScreen({
  mode,
  difficulty,
  redDifficulty,
  blackDifficulty,
  playerSide,
  labelStyle,
  language,
  soundEnabled,
  onToggleLanguage,
  onToggleSound,
  onModeChange,
  onDifficultyChange,
  onRedDifficultyChange,
  onBlackDifficultyChange,
  onPlayerSideChange,
  onLabelStyleChange,
  onStartGame,
  onEnterOnlineRoom,
}: TitleScreenProps) {
  const [step, setStep] = useState<'menu' | 'setup'>('menu');
  const t = STRINGS[language];

  const pickMode = (m: GameMode) => {
    onModeChange(m);
    setStep('setup');
  };

  const modeTitle =
    mode === 'ai'
      ? t.modeAi
      : mode === 'pvp'
      ? t.modePvp
      : mode === 'online'
      ? t.modeOnline
      : t.modeAivai;

  return (
    <main className="game-scene min-h-[100dvh] flex items-center justify-center overflow-hidden px-4 py-8">
      {/* Corner controls: Language + Sound */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleLanguage}
          title={t.toggleLangTitle}
          className="btn-round"
        >
          <span className="btn-round-face !w-11 !h-11 text-xs font-extrabold tracking-wider">
            {language.toUpperCase()}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={t.toggleSoundTitle}
          className="btn-round"
        >
          <span className="btn-round-face !w-11 !h-11">
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </span>
        </button>
      </div>

      {/* Decorative floating pieces */}
      <div className="pointer-events-none absolute inset-0 z-0 hidden md:block">
        <PieceDisc side="black" type="chariot" size={92} className="float-slow absolute left-[7%] top-[14%] opacity-80" style={{ ['--rot' as string]: '-14deg' }} />
        <PieceDisc side="red" type="horse" size={70} className="float-slow absolute left-[12%] bottom-[16%] opacity-70" style={{ ['--rot' as string]: '10deg', animationDelay: '1.2s' }} />
        <PieceDisc side="red" type="cannon" size={84} className="float-slow absolute right-[8%] top-[20%] opacity-80" style={{ ['--rot' as string]: '12deg', animationDelay: '0.6s' }} />
        <PieceDisc side="black" type="soldier" size={64} className="float-slow absolute right-[13%] bottom-[14%] opacity-70" style={{ ['--rot' as string]: '-8deg', animationDelay: '1.8s' }} />
      </div>

      <div className="relative z-10 w-full max-w-[460px] flex flex-col items-center">
        {/* Logo */}
        <div className="flex flex-col items-center mb-7">
          <div className="flex items-center gap-4 mb-2">
            <PieceDisc side="red" type="general" size={64} />
            <h1
              className="text-gold font-bold leading-none drop-shadow-[0_4px_0_rgba(60,10,0,0.9)]"
              style={{ fontFamily: 'var(--font-hanzi), serif', fontSize: 'clamp(64px, 14vw, 104px)' }}
            >
              象棋
            </h1>
            <PieceDisc side="black" type="general" size={64} />
          </div>
          <div className="flex items-center gap-3">
            <span className="h-[2px] w-10 bg-gradient-to-r from-transparent to-[#f0c25a]" />
            <p className="font-display text-2xl sm:text-3xl font-bold tracking-[0.18em] text-gold text-center">
              {t.brandTitle}
            </p>
            <span className="h-[2px] w-10 bg-gradient-to-l from-transparent to-[#f0c25a]" />
          </div>
        </div>

        {step === 'menu' ? (
          <div className="w-full flex flex-col gap-3.5 px-6">
            <button
              type="button"
              onClick={() => pickMode('online')}
              className="btn-game btn-gold w-full py-4 text-lg flex items-center justify-center gap-2.5"
            >
              <Globe className="w-5 h-5" />
              <span>{t.modeOnline}</span>
            </button>
            <button type="button" onClick={() => pickMode('ai')} className="btn-game btn-red w-full py-4 text-lg">
              {t.modeAi}
            </button>
            <button type="button" onClick={() => pickMode('pvp')} className="btn-game btn-wood w-full py-4 text-lg">
              {t.modePvp}
            </button>
            <button type="button" onClick={() => pickMode('aivai')} className="btn-game btn-wood w-full py-4 text-lg">
              {t.modeAivai}
            </button>
            <p className="mt-2 text-center text-xs text-[#d9b98a]/70">
              {t.chooseModeHint}
            </p>
          </div>
        ) : (
          <div className="panel-lacquer w-full p-5 sm:p-6">
            {/* Panel header */}
            <div className="flex items-center justify-between mb-5">
              <button
                type="button"
                onClick={() => setStep('menu')}
                className="flex items-center gap-1 text-sm font-bold text-[#e9cf9a] hover:text-[#fff0c8] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <h2 className="font-display text-xl font-bold text-gold">{modeTitle}</h2>
              <span className="w-16" />
            </div>

            <div className="space-y-5">
              {mode === 'ai' && (
                <>
                  <div>
                    <SectionTitle>{t.opponent}</SectionTitle>
                    <LevelPicker value={difficulty} language={language} onChange={onDifficultyChange} />
                  </div>
                  <div>
                    <SectionTitle>{t.yourSide}</SectionTitle>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-active={playerSide === 'red'}
                        onClick={() => onPlayerSideChange('red')}
                        className="chip flex items-center justify-center gap-2"
                      >
                        <PieceDisc side="red" type="general" size={28} />
                        <span className="text-xs sm:text-sm">{t.redFirst}</span>
                      </button>
                      <button
                        type="button"
                        data-active={playerSide === 'black'}
                        onClick={() => onPlayerSideChange('black')}
                        className="chip flex items-center justify-center gap-2"
                      >
                        <PieceDisc side="black" type="general" size={28} />
                        <span className="text-xs sm:text-sm">{t.blackSecond}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {mode === 'aivai' && (
                <>
                  <div>
                    <SectionTitle>{t.redAi}</SectionTitle>
                    <LevelPicker value={redDifficulty} language={language} onChange={onRedDifficultyChange} />
                  </div>
                  <div>
                    <SectionTitle>{t.blackAi}</SectionTitle>
                    <LevelPicker value={blackDifficulty} language={language} onChange={onBlackDifficultyChange} />
                  </div>
                </>
              )}

              {mode === 'pvp' && (
                <div className="flex items-center justify-center gap-5 py-2">
                  <div className="flex flex-col items-center gap-2">
                    <PieceDisc side="red" type="general" size={56} />
                    <span className="text-sm font-bold text-[#ffb4a6]">{t.player1}</span>
                  </div>
                  <span className="font-display text-2xl font-bold text-gold">VS</span>
                  <div className="flex flex-col items-center gap-2">
                    <PieceDisc side="black" type="general" size={56} />
                    <span className="text-sm font-bold text-[#efe2c8]">{t.player2}</span>
                  </div>
                </div>
              )}

              {mode === 'online' ? (
                <OnlineLobbyPanel
                  language={language}
                  onEnterOnlineRoom={onEnterOnlineRoom}
                />
              ) : (
                <>
                  <div>
                    <SectionTitle>{t.pieceFace}</SectionTitle>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-active={labelStyle === 'hanzi'}
                        onClick={() => onLabelStyleChange('hanzi')}
                        className="chip"
                      >
                        {t.hanziOnly}
                      </button>
                      <button
                        type="button"
                        data-active={labelStyle === 'bilingual'}
                        onClick={() => onLabelStyleChange('bilingual')}
                        className="chip"
                      >
                        {t.bilingualLabel}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {mode !== 'online' && (
              <button
                type="button"
                onClick={onStartGame}
                className="btn-game btn-gold w-full mt-6 py-4 text-xl tracking-[0.15em]"
              >
                {t.startMatch}
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
