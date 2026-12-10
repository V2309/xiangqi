'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Home,
  Languages,
  Link2,
  Loader2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useOnlineRoom } from '@/hooks/use-online-room';
import { setActiveRoomCode } from '@/lib/online/guest-identity';
import { computeBestAIMove } from '@/lib/xiangqi/ai';
import {
  applyMove,
  calculateMaterial,
  createInitialBoard,
  evaluateGameStatus,
  findGeneral,
  formatVietnameseNotation,
  getBoardHash,
  getLegalMovesForPiece,
  isInCheck,
  oppositeSide,
  validateMove,
} from '@/lib/xiangqi/engine';
import { soundEngine } from '@/lib/xiangqi/sound';
import { STRINGS } from '@/lib/xiangqi/i18n';
import {
  AiMatchSpeed,
  BoardGrid,
  Difficulty,
  GameMode,
  GameResult,
  GameState,
  LabelStyle,
  Language,
  MoveRecord,
  Piece,
  Position,
  Side,
} from '@/lib/xiangqi/types';
import GamePanel from './GamePanel';
import PlayerPlate from './PlayerPlate';
import TitleScreen from './TitleScreen';
import XiangqiBoard, { ErrorVisualCue } from './XiangqiBoard';

interface HistorySnapshot {
  board: BoardGrid;
  turn: Side;
  lastMove: { from: Position; to: Position } | null;
  moveHistory: MoveRecord[];
  capturedByRed: Piece[];
  capturedByBlack: Piece[];
  hashHistory: string[];
  halfMovesWithoutCapture: number;
}

const LEVEL_STARS: Record<Difficulty, number> = { easy: 1, normal: 2, hard: 3 };
const EMPTY_POSITIONS: Position[] = [];

function formatClock(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface XiangqiGameProps {
  initialOnlineRoomCode?: string;
}

export default function XiangqiGame({ initialOnlineRoomCode }: XiangqiGameProps = {}) {
  const router = useRouter();
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(
    initialOnlineRoomCode ? initialOnlineRoomCode.toUpperCase() : null
  );
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  // Game State Machine
  const [gameState, setGameState] = useState<GameState>(
    initialOnlineRoomCode ? 'PLAYING' : 'TITLE_MENU'
  );

  // Settings
  const [mode, setMode] = useState<GameMode>(initialOnlineRoomCode ? 'online' : 'ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [redDifficulty, setRedDifficulty] = useState<Difficulty>('hard');
  const [blackDifficulty, setBlackDifficulty] = useState<Difficulty>('hard');
  const [aiSpeed, setAiSpeed] = useState<AiMatchSpeed>('normal');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [playerSide, setPlayerSide] = useState<Side>('red');
  const [labelStyle, setLabelStyle] = useState<LabelStyle>('hanzi');
  const [language, setLanguage] = useState<Language>('vi');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showLegalMoves, setShowLegalMoves] = useState<boolean>(true);
  const [flipped, setFlipped] = useState<boolean>(false);

  const t = STRINGS[language];

  // Match State
  const [board, setBoard] = useState<BoardGrid>(() => createInitialBoard());
  const [turn, setTurn] = useState<Side>('red');
  const [selectedPos, setSelectedPos] = useState<Position | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Position; to: Position } | null>(null);
  const [hintMove, setHintMove] = useState<{ from: Position; to: Position } | null>(null);
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([]);
  const [capturedByRed, setCapturedByRed] = useState<Piece[]>([]);
  const [capturedByBlack, setCapturedByBlack] = useState<Piece[]>([]);
  const [hashHistory, setHashHistory] = useState<string[]>(() => [
    getBoardHash(createInitialBoard(), 'red'),
  ]);
  const [halfMovesWithoutCapture, setHalfMovesWithoutCapture] = useState<number>(0);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [clock, setClock] = useState<{ red: number; black: number }>({ red: 0, black: 0 });

  // Feedback State
  const [activeError, setActiveError] = useState<{ id: number; title: string; reason: string } | null>(
    null
  );
  const [errorCue, setErrorCue] = useState<ErrorVisualCue | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);

  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorCueIdRef = useRef<number>(0);

  const isOnline = mode === 'online' && Boolean(onlineRoomCode);
  const online = useOnlineRoom(isOnline ? onlineRoomCode : null);
  const onlineRoomStatus = online.room?.status ?? null;
  const onlineMySide = online.mySide;
  const onlineSubmitting = online.submitting;
  const onlineSubmitMove = online.submitMove;
  const onlineSendAction = online.sendAction;

  // Sync flipped orientation once online side is known
  useEffect(() => {
    if (isOnline && online.mySide) {
      setFlipped(online.mySide === 'black');
    }
  }, [isOnline, online.mySide]);

  // Clear local selection whenever online board advances
  useEffect(() => {
    if (isOnline) {
      setSelectedPos(null);
      setHintMove(null);
    }
  }, [isOnline, online.replayed.moveHistory.length]);

  // Open result modal when online game finishes
  useEffect(() => {
    if (isOnline && online.room?.status === 'finished') {
      setShowResultModal(true);
    }
  }, [isOnline, online.room?.status]);

  // Auto-navigate when rematch room is created
  useEffect(() => {
    if (isOnline && online.room?.nextRoomCode && online.room.nextRoomCode !== onlineRoomCode) {
      const nextCode = online.room.nextRoomCode;
      setShowResultModal(false);
      setOnlineRoomCode(nextCode);
      router.replace(`/online/${nextCode}`);
    }
  }, [isOnline, online.room?.nextRoomCode, onlineRoomCode, router]);

  // Unified active match state (online derives from RTDB + optimistic move, offline uses local state)
  const activeBoard = isOnline ? online.replayed.board : board;
  const activeTurn = isOnline ? online.replayed.turn : turn;
  const activeLastMove = isOnline ? online.replayed.lastMove : lastMove;
  const activeMoveHistory = isOnline ? online.replayed.moveHistory : moveHistory;
  const activeCapturedByRed = isOnline ? online.replayed.capturedByRed : capturedByRed;
  const activeCapturedByBlack = isOnline ? online.replayed.capturedByBlack : capturedByBlack;
  const activeClock = isOnline ? online.clockSec : clock;

  const activeGameState: GameState = useMemo(() => {
    if (!isOnline) return gameState;
    if (online.room?.status === 'finished') return 'GAME_OVER';
    return 'PLAYING';
  }, [isOnline, gameState, online.room?.status]);

  const activeGameResult: GameResult | null = useMemo(() => {
    if (!isOnline) return gameResult;
    const r = online.room?.result;
    if (!r) return null;
    if (r.reason === 'RESIGNATION') {
      const winnerSide: Side = r.winner === 'draw' ? 'red' : r.winner;
      const loserSide: Side = r.resignedBy ?? oppositeSide(winnerSide);
      return {
        winner: r.winner,
        reason: r.reason,
        headline: t.resignHeadline(winnerSide),
        detail: t.resignDetail(loserSide, activeMoveHistory.length),
      };
    }
    const text = t.endReasonText(r.reason, r.winner);
    return {
      winner: r.winner,
      reason: r.reason,
      headline: text.headline,
      detail: text.detail,
    };
  }, [isOnline, gameResult, online.room?.result, t, activeMoveHistory.length]);

  const clearAITimer = useCallback(() => {
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearAITimer();
  }, [clearAITimer]);

  // Escape key clears piece selection
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedPos(null);
        setHintMove(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Game clock: count up for the side to move (offline modes only; online uses server countdown)
  const clockRunning = !isOnline && gameState === 'PLAYING' && !(mode === 'aivai' && isPaused);
  useEffect(() => {
    if (!clockRunning) return;
    const id = setInterval(() => {
      setClock((c) => ({ ...c, [turn]: c[turn] + 1 }));
    }, 1000);
    return () => clearInterval(id);
  }, [clockRunning, turn]);

  // Auto-dismiss illegal move toast
  useEffect(() => {
    if (!activeError) return;
    const id = setTimeout(() => setActiveError(null), 2600);
    return () => clearTimeout(id);
  }, [activeError]);

  const resetMatch = useCallback(
    (nextMode = mode, nextSide = playerSide) => {
      clearAITimer();
      const freshBoard = createInitialBoard();
      setBoard(freshBoard);
      setTurn('red');
      setSelectedPos(null);
      setLastMove(null);
      setHintMove(null);
      setMoveHistory([]);
      setCapturedByRed([]);
      setCapturedByBlack([]);
      setHashHistory([getBoardHash(freshBoard, 'red')]);
      setHalfMovesWithoutCapture(0);
      setUndoStack([]);
      setClock({ red: 0, black: 0 });
      setActiveError(null);
      setErrorCue(null);
      setGameResult(null);
      setShowResultModal(false);
      setIsPaused(false);
      setFlipped(nextMode === 'ai' && nextSide === 'black');
      setGameState('PLAYING');
    },
    [clearAITimer, mode, playerSide]
  );

  const commitMove = useCallback(
    (from: Position, to: Position) => {
      const piece = board[from.row][from.col];
      if (!piece) return;

      const captured = board[to.row][to.col];
      const notation = formatVietnameseNotation(board, from, to);

      const snapshot: HistorySnapshot = {
        board,
        turn,
        lastMove,
        moveHistory,
        capturedByRed,
        capturedByBlack,
        hashHistory,
        halfMovesWithoutCapture,
      };

      const nextBoard = applyMove(board, from, to);
      const nextTurn = oppositeSide(turn);
      const gaveCheck = isInCheck(nextBoard, nextTurn);
      const nextHash = getBoardHash(nextBoard, nextTurn);
      const nextHashHistory = [...hashHistory, nextHash];
      const nextHalfMoves = captured ? 0 : halfMovesWithoutCapture + 1;

      const record: MoveRecord = {
        moveNumber: moveHistory.length + 1,
        side: turn,
        from,
        to,
        piece,
        captured,
        notation,
        gaveCheck,
        boardHash: nextHash,
      };

      setUndoStack((prev) => [...prev, snapshot]);
      setBoard(nextBoard);
      setTurn(nextTurn);
      setLastMove({ from, to });
      setSelectedPos(null);
      setHintMove(null);
      setActiveError(null);
      setErrorCue(null);
      setMoveHistory((prev) => [...prev, record]);
      setHashHistory(nextHashHistory);
      setHalfMovesWithoutCapture(nextHalfMoves);

      if (captured) {
        if (turn === 'red') setCapturedByRed((prev) => [...prev, captured]);
        else setCapturedByBlack((prev) => [...prev, captured]);
      }

      const endStatus = evaluateGameStatus(nextBoard, nextTurn, nextHashHistory, nextHalfMoves);

      if (endStatus) {
        setGameResult(endStatus);
        setGameState('GAME_OVER');
        setShowResultModal(true);
        const userWon =
          mode === 'ai' ? endStatus.winner === playerSide : endStatus.winner !== 'draw';
        soundEngine.playGameOver(userWon);
      } else if (gaveCheck) {
        soundEngine.playCheck();
      } else if (captured) {
        soundEngine.playCapture();
      } else {
        soundEngine.playMove();
      }
    },
    [
      board,
      turn,
      lastMove,
      moveHistory,
      capturedByRed,
      capturedByBlack,
      hashHistory,
      halfMovesWithoutCapture,
      mode,
      playerSide,
    ]
  );

  // AI Turn Effect (supports both Human vs AI and AI vs AI)
  const isAITurn =
    !isOnline &&
    gameState === 'PLAYING' &&
    ((mode === 'ai' && turn !== playerSide) || (mode === 'aivai' && !isPaused));
  const isAIThinking = isAITurn;

  useEffect(() => {
    if (!isAITurn) return;

    const aiSide = mode === 'aivai' ? turn : oppositeSide(playerSide);
    const activeDifficulty =
      mode === 'aivai' ? (turn === 'red' ? redDifficulty : blackDifficulty) : difficulty;

    const delayMs =
      mode === 'aivai'
        ? aiSpeed === 'slow'
          ? 1050
          : aiSpeed === 'fast'
          ? 220
          : 580
        : activeDifficulty === 'easy'
        ? 420
        : activeDifficulty === 'normal'
        ? 500
        : 520;

    aiTimerRef.current = setTimeout(() => {
      const result = computeBestAIMove(
        board,
        aiSide,
        activeDifficulty,
        moveHistory.length,
        hashHistory
      );
      aiTimerRef.current = null;
      if (result) commitMove(result.move.from, result.move.to);
    }, delayMs);

    return () => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [
    isAITurn,
    mode,
    turn,
    board,
    difficulty,
    redDifficulty,
    blackDifficulty,
    aiSpeed,
    playerSide,
    moveHistory.length,
    hashHistory,
    commitMove,
  ]);

  const showIllegal = useCallback(
    (title: string, reason: string, shakePos?: Position, highlightSquares: Position[] = []) => {
      soundEngine.playError();
      errorCueIdRef.current += 1;
      setActiveError({ id: errorCueIdRef.current, title, reason });
      setErrorCue({ id: errorCueIdRef.current, shakePos, highlightSquares });
    },
    []
  );

  const handleSquareClick = useCallback(
    (pos: Position) => {
      if (activeGameState !== 'PLAYING' || isAIThinking) return;
      if (mode === 'aivai') return;
      if (mode === 'ai' && activeTurn !== playerSide) return;

      if (isOnline) {
        if (onlineRoomStatus !== 'playing' || !onlineMySide) return;
        if (onlineSubmitting) return;
        if (activeTurn !== onlineMySide) {
          showIllegal(t.notYourTurnTitle, t.notYourTurnReason(activeTurn), pos, [pos]);
          return;
        }
      }

      const clickedPiece = activeBoard[pos.row][pos.col];

      if (!selectedPos) {
        if (!clickedPiece) return;
        if (clickedPiece.side !== activeTurn) {
          showIllegal(
            t.notYourTurnTitle,
            t.notYourTurnReason(activeTurn),
            pos,
            [pos]
          );
          return;
        }
        setSelectedPos(pos);
        setActiveError(null);
        return;
      }

      if (selectedPos.row === pos.row && selectedPos.col === pos.col) {
        setSelectedPos(null);
        return;
      }

      if (clickedPiece && clickedPiece.side === activeTurn) {
        setSelectedPos(pos);
        setActiveError(null);
        return;
      }

      const validation = validateMove(activeBoard, selectedPos, pos, activeTurn);
      if (!validation.valid) {
        showIllegal(
          t.ruleErrorTitle(validation.errorCode, validation.title),
          language === 'vi'
            ? (validation.reason ?? t.illegalMoveFallbackReason)
            : t.illegalMoveFallbackReason,
          selectedPos,
          validation.highlightSquares ?? [pos]
        );
        return;
      }

      if (isOnline) {
        const from = selectedPos;
        setSelectedPos(null);
        setActiveError(null);
        onlineSubmitMove(from, pos).then((res) => {
          if (!res.ok) {
            showIllegal(
              res.title ?? t.illegalMoveFallbackTitle,
              res.reason ?? res.error ?? t.illegalMoveFallbackReason,
              from,
              [pos]
            );
          }
        });
        return;
      }

      commitMove(selectedPos, pos);
    },
    [
      activeGameState,
      isAIThinking,
      mode,
      activeTurn,
      playerSide,
      isOnline,
      onlineRoomStatus,
      onlineMySide,
      onlineSubmitting,
      onlineSubmitMove,
      activeBoard,
      selectedPos,
      showIllegal,
      commitMove,
      t,
      language,
    ]
  );

  const handleUndo = useCallback(() => {
    if (isOnline) {
      if (onlineRoomStatus === 'playing' && activeMoveHistory.length > 0) {
        onlineSendAction('request_undo');
      }
      return;
    }
    if (undoStack.length === 0) return;
    if (mode !== 'aivai' && isAIThinking) return;
    clearAITimer();

    if (mode === 'aivai') setIsPaused(true);

    let stepsBack = 1;
    if (mode === 'ai' && turn === playerSide && undoStack.length >= 2) stepsBack = 2;

    const targetIndex = Math.max(0, undoStack.length - stepsBack);
    const snap = undoStack[targetIndex];
    setUndoStack((prev) => prev.slice(0, targetIndex));
    setBoard(snap.board);
    setTurn(snap.turn);
    setLastMove(snap.lastMove);
    setMoveHistory(snap.moveHistory);
    setCapturedByRed(snap.capturedByRed);
    setCapturedByBlack(snap.capturedByBlack);
    setHashHistory(snap.hashHistory);
    setHalfMovesWithoutCapture(snap.halfMovesWithoutCapture);
    setSelectedPos(null);
    setHintMove(null);
    setActiveError(null);
    setErrorCue(null);
    setGameResult(null);
    setShowResultModal(false);
    setGameState('PLAYING');
  }, [isOnline, onlineRoomStatus, onlineSendAction, activeMoveHistory.length, undoStack, isAIThinking, clearAITimer, mode, turn, playerSide]);

  const handleTogglePause = useCallback(() => {
    if (mode !== 'aivai' || gameState !== 'PLAYING') return;
    setIsPaused((prev) => {
      if (!prev) clearAITimer();
      return !prev;
    });
  }, [mode, gameState, clearAITimer]);

  const handleStepAIMove = useCallback(() => {
    if (mode !== 'aivai' || gameState !== 'PLAYING' || !isPaused) return;
    const activeDifficulty = turn === 'red' ? redDifficulty : blackDifficulty;
    const result = computeBestAIMove(board, turn, activeDifficulty, moveHistory.length, hashHistory);
    if (result) commitMove(result.move.from, result.move.to);
  }, [
    mode,
    gameState,
    isPaused,
    turn,
    redDifficulty,
    blackDifficulty,
    board,
    moveHistory.length,
    hashHistory,
    commitMove,
  ]);

  const handleHint = useCallback(() => {
    if (gameState !== 'PLAYING' || isAIThinking) return;
    const suggestion = computeBestAIMove(board, turn, 'normal', moveHistory.length, hashHistory);
    if (suggestion) {
      setHintMove({ from: suggestion.move.from, to: suggestion.move.to });
      setSelectedPos(suggestion.move.from);
      soundEngine.playMove();
    }
  }, [gameState, isAIThinking, board, turn, moveHistory.length, hashHistory]);

  const handleResign = useCallback(() => {
    if (isOnline) {
      if (onlineRoomStatus === 'playing') {
        onlineSendAction('resign');
      }
      return;
    }
    if (gameState !== 'PLAYING') return;
    clearAITimer();
    const loser = mode === 'ai' ? playerSide : turn;
    const winner = oppositeSide(loser);
    setGameResult({
      winner,
      reason: 'RESIGNATION',
      headline: t.resignHeadline(winner),
      detail: t.resignDetail(loser, moveHistory.length),
    });
    setGameState('GAME_OVER');
    setShowResultModal(true);
    soundEngine.playGameOver(false);
  }, [isOnline, onlineRoomStatus, onlineSendAction, gameState, clearAITimer, mode, playerSide, turn, moveHistory.length, t]);

  const handleOfferDraw = useCallback(() => {
    if (isOnline && onlineRoomStatus === 'playing') {
      onlineSendAction('offer_draw');
    }
  }, [isOnline, onlineRoomStatus, onlineSendAction]);

  const handleFlipBoard = useCallback(() => {
    setFlipped((f) => !f);
  }, []);

  const handleEnterOnlineRoom = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      setMode('online');
      setOnlineRoomCode(normalized);
      setGameState('PLAYING');
      router.push(`/online/${normalized}`);
    },
    [router]
  );

  const handleCopy = useCallback((kind: 'code' | 'link') => {
    if (!onlineRoomCode || typeof window === 'undefined') return;
    const value =
      kind === 'code'
        ? onlineRoomCode
        : `${window.location.origin}/online/${onlineRoomCode}`;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(kind);
    setTimeout(() => setCopiedField(null), 1800);
  }, [onlineRoomCode]);

  const goToMenu = useCallback(() => {
    clearAITimer();
    setShowResultModal(false);
    if (isOnline) {
      if (onlineRoomStatus !== 'playing') {
        setActiveRoomCode(null);
      }
      // Notify server so waiting rooms or empty finished rooms are deleted immediately
      if (onlineRoomStatus === 'waiting' || onlineRoomStatus === 'finished') {
        onlineSendAction('leave_room');
      }
      setOnlineRoomCode(null);
      setMode('ai');
      setGameState('TITLE_MENU');
      router.push('/');
      return;
    }
    setGameState('TITLE_MENU');
  }, [clearAITimer, isOnline, onlineRoomStatus, onlineSendAction, router]);

  const legalTargets = useMemo(() => {
    if (!selectedPos || activeGameState !== 'PLAYING') return [];
    return getLegalMovesForPiece(activeBoard, selectedPos);
  }, [activeBoard, selectedPos, activeGameState]);

  const currentInCheck = useMemo(() => isInCheck(activeBoard, activeTurn), [activeBoard, activeTurn]);

  const checkGeneralPos = useMemo(() => {
    if (!currentInCheck) return null;
    return findGeneral(activeBoard, activeTurn);
  }, [activeBoard, activeTurn, currentInCheck]);

  const material = useMemo(() => calculateMaterial(activeBoard), [activeBoard]);

  // ---------- Player plate info ----------
  const playerInfo = (side: Side) => {
    if (isOnline) {
      const p = online.room?.players?.[side];
      const fallback = side === 'red' ? t.redSide : t.blackSide;
      const label = p?.name
        ? online.mySide === side
          ? `${p.name} (${t.you})`
          : p.name
        : fallback;
      return { name: label, stars: 0 };
    }
    if (mode === 'ai') {
      return side === playerSide
        ? { name: t.you, stars: 0 }
        : { name: `${t.aiPrefix} · ${t.difficulty[difficulty].title}`, stars: LEVEL_STARS[difficulty] };
    }
    if (mode === 'aivai') {
      const d = side === 'red' ? redDifficulty : blackDifficulty;
      return {
        name: `${side === 'red' ? t.aiRed : t.aiBlack} · ${t.difficulty[d].title}`,
        stars: LEVEL_STARS[d],
      };
    }
    return { name: side === 'red' ? t.redSide : t.blackSide, stars: 0 };
  };

  const renderPlate = (side: Side, className = '') => {
    const info = playerInfo(side);
    const lead = side === 'red' ? material.diff : -material.diff;
    const onlinePresence = isOnline
      ? online.room?.players?.[side]
        ? Boolean(online.room?.presence?.[side]?.online ?? true)
        : false
      : undefined;

    return (
      <PlayerPlate
        side={side}
        name={info.name}
        stars={info.stars}
        className={className}
        isActive={
          activeGameState === 'PLAYING' &&
          (!isOnline || online.room?.status === 'playing') &&
          activeTurn === side
        }
        isThinking={isAIThinking && activeTurn === side}
        captured={side === 'red' ? activeCapturedByRed : activeCapturedByBlack}
        materialLead={lead}
        seconds={activeClock[side]}
        language={language}
        onlineStatus={onlinePresence}
        isCountdown={isOnline}
      />
    );
  };

  const topSide: Side = flipped ? 'red' : 'black';
  const bottomSide: Side = oppositeSide(topSide);

  // ---------- Result banner perspective ----------
  const localizedResult = (() => {
    if (!activeGameResult) return null;
    if (activeGameResult.reason === 'RESIGNATION') {
      const winnerSide = activeGameResult.winner === 'draw' ? 'red' : activeGameResult.winner;
      return {
        headline: t.resignHeadline(winnerSide),
        detail: language === 'vi' ? activeGameResult.detail : '',
      };
    }
    return t.endReasonText(activeGameResult.reason, activeGameResult.winner);
  })();

  const resultView = (() => {
    if (!activeGameResult) return null;
    if (activeGameResult.winner === 'draw') {
      return { glyph: '和', title: t.draw, tone: 'gold' as const };
    }
    if (mode === 'ai' || (isOnline && online.mySide)) {
      const myPerspectiveSide = isOnline ? online.mySide : playerSide;
      const won = activeGameResult.winner === myPerspectiveSide;
      return won
        ? { glyph: '勝', title: t.victory, tone: 'red' as const }
        : { glyph: '負', title: t.defeat, tone: 'dark' as const };
    }
    return {
      glyph: '勝',
      title: t.sideWins(activeGameResult.winner),
      tone: activeGameResult.winner === 'red' ? ('red' as const) : ('dark' as const),
    };
  })();

  if (activeGameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        mode={mode}
        difficulty={difficulty}
        redDifficulty={redDifficulty}
        blackDifficulty={blackDifficulty}
        playerSide={playerSide}
        labelStyle={labelStyle}
        language={language}
        soundEnabled={soundEnabled}
        onToggleLanguage={() => setLanguage((l) => (l === 'vi' ? 'en' : 'vi'))}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        onModeChange={setMode}
        onDifficultyChange={setDifficulty}
        onRedDifficultyChange={setRedDifficulty}
        onBlackDifficultyChange={setBlackDifficulty}
        onPlayerSideChange={setPlayerSide}
        onLabelStyleChange={setLabelStyle}
        onStartGame={() => resetMatch(mode, playerSide)}
        onEnterOnlineRoom={handleEnterOnlineRoom}
      />
    );
  }

  const pendingAction = isOnline ? online.room?.pendingAction ?? null : null;
  const isIncomingPending = Boolean(
    pendingAction && online.mySide && pendingAction.fromSide !== online.mySide
  );
  const isOutgoingPending = Boolean(
    pendingAction && online.mySide && pendingAction.fromSide === online.mySide
  );

  return (
    <div className="game-scene min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col">
      {/* Mobile top bar */}
      <header className="lg:hidden relative z-10 shrink-0 h-[40px] px-2 sm:px-3 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent">
        <button type="button" onClick={goToMenu} className="btn-game btn-wood px-2.5 py-1 text-sm">
          <Home className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <span
            className="text-gold text-xl font-bold leading-none"
            style={{ fontFamily: 'var(--font-hanzi), serif' }}
          >
            象棋
          </span>
          <span className="font-display text-base font-bold tracking-[0.15em] text-gold">
            {t.brandShort}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage((l) => (l === 'vi' ? 'en' : 'vi'))}
            title={t.toggleLangTitle}
            className="btn-game btn-wood w-8 h-8 !rounded-full text-[11px] font-extrabold"
          >
            {language.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setShowLegalMoves((v) => !v)}
            title={t.toggleLegalMovesTitle}
            aria-pressed={showLegalMoves}
            className={`btn-game w-8 h-8 !rounded-full ${
              showLegalMoves ? 'btn-gold' : 'btn-wood opacity-75'
            }`}
          >
            {showLegalMoves ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setLabelStyle((p) => (p === 'bilingual' ? 'hanzi' : 'bilingual'))}
            title={t.toggleLabelTitle}
            className="btn-game btn-wood w-8 h-8 !rounded-full"
          >
            <Languages className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title={t.toggleSoundTitle}
            className="btn-game btn-wood w-8 h-8 !rounded-full"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-1.5 sm:px-2.5 lg:py-2 pb-2 flex flex-col lg:flex-row gap-2.5 lg:items-stretch">
        {/* Desktop left rail: controls + both player plates */}
        <aside className="hidden lg:flex lg:w-[240px] xl:w-[260px] shrink-0 flex-col justify-between py-1">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-1.5">
              <button type="button" onClick={goToMenu} className="btn-game btn-wood px-2.5 py-1 text-xs">
                <Home className="w-3.5 h-3.5" />
                <span>{t.lobby}</span>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLegalMoves((v) => !v)}
                  title={t.toggleLegalMovesTitle}
                  aria-pressed={showLegalMoves}
                  className={`btn-game w-8 h-8 !rounded-full ${
                    showLegalMoves ? 'btn-gold' : 'btn-wood opacity-75'
                  }`}
                >
                  {showLegalMoves ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage((l) => (l === 'vi' ? 'en' : 'vi'))}
                  title={t.toggleLangTitle}
                  className="btn-game btn-wood w-8 h-8 !rounded-full text-[11px] font-extrabold"
                >
                  {language.toUpperCase()}
                </button>
                <button
                  type="button"
                  onClick={() => setLabelStyle((p) => (p === 'bilingual' ? 'hanzi' : 'bilingual'))}
                  title={t.toggleLabelTitle}
                  className="btn-game btn-wood w-8 h-8 !rounded-full"
                >
                  <Languages className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  title={t.toggleSoundTitle}
                  className="btn-game btn-wood w-8 h-8 !rounded-full"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {renderPlate(topSide, 'w-full')}
          </div>

          <div className="flex flex-col items-center gap-1 opacity-75 select-none">
            <span
              className="text-gold text-3xl font-bold leading-none"
              style={{ fontFamily: 'var(--font-hanzi), serif' }}
            >
              象棋
            </span>
            <span className="font-display text-xs font-bold tracking-[0.2em] text-gold">
              {t.brandShort}
            </span>
          </div>

          <div>{renderPlate(bottomSide, 'w-full')}</div>
        </aside>

        {/* Board column (full height on desktop) */}
        <section className="flex-1 min-w-0 flex flex-col items-center justify-center">
          {renderPlate(topSide, 'lg:hidden board-size mx-auto mb-1')}

          <div className="relative board-size">
            <XiangqiBoard
              board={activeBoard}
              flipped={flipped}
              labelStyle={labelStyle}
              language={language}
              selectedPos={selectedPos}
              legalTargets={showLegalMoves ? legalTargets : EMPTY_POSITIONS}
              lastMove={activeLastMove}
              hintMove={hintMove}
              checkGeneralPos={checkGeneralPos}
              errorCue={errorCue}
              interactive={
                activeGameState === 'PLAYING' &&
                mode !== 'aivai' &&
                !isAIThinking &&
                (!isOnline ||
                  (online.room?.status === 'playing' &&
                    online.mySide === activeTurn &&
                    !online.submitting))
              }
              onSquareClick={handleSquareClick}
            />

            {/* Online: Reconnecting badge */}
            {isOnline && !online.isConnected && !online.loading && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#2a0e07]/95 border border-[#e24a3a] px-3.5 py-1 flex items-center gap-2 text-xs font-bold text-[#ffb4a6] shadow-lg">
                <WifiOff className="w-3.5 h-3.5 animate-pulse" />
                <span>{t.online.reconnecting}</span>
              </div>
            )}

            {/* Online: Opponent disconnected grace countdown */}
            {isOnline &&
              online.isConnected &&
              online.opponentDisconnectSec !== null &&
              !isIncomingPending &&
              !isOutgoingPending && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#2a0e07]/95 border border-[#f0c25a] px-3.5 py-1.5 flex items-center gap-2 text-xs font-bold text-[#ffe39b] shadow-lg whitespace-nowrap">
                  <WifiOff className="w-3.5 h-3.5 text-[#f87171] animate-pulse shrink-0" />
                  <span>{t.online.opponentDisconnectedCountdown(online.opponentDisconnectSec)}</span>
                </div>
              )}

            {/* Online: Loading / Error / Waiting Room overlay */}
            {isOnline && (online.loading || online.errorCode || online.room?.status === 'waiting') && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4 rounded-xl">
                <div className="panel-lacquer w-full max-w-xs p-5 text-center space-y-4">
                  {online.loading ? (
                    <div className="py-4 flex flex-col items-center gap-3">
                      <Loader2 className="w-8 h-8 text-[#f0c25a] animate-spin" />
                      <p className="text-sm font-bold text-[#f1dcb8]">{t.online.reconnecting}</p>
                    </div>
                  ) : online.errorCode ? (
                    <>
                      <p className="text-sm font-bold text-[#ffb4a6]">
                        {online.errorCode === 'FIREBASE_NOT_CONFIGURED'
                          ? t.online.firebaseNotConfigured
                          : online.errorCode === 'ROOM_NOT_FOUND'
                          ? t.online.roomNotFound
                          : online.errorCode === 'ROOM_FULL'
                          ? t.online.roomFull
                          : online.errorCode}
                      </p>
                      <button
                        type="button"
                        onClick={goToMenu}
                        className="btn-game btn-wood w-full py-2.5 text-sm"
                      >
                        {t.toLobby}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#ffe39b]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.online.waitingOpponent}</span>
                      </div>
                      <p className="text-xs text-[#d9b98a] leading-snug">
                        {t.online.shareCodeHint}
                      </p>
                      <div className="rounded-xl bg-black/40 border border-[#f0c25a]/60 py-3 px-4">
                        <p className="text-[10px] tracking-[0.22em] text-[#d9b98a]/80">
                          {t.online.roomCodeLabel}
                        </p>
                        <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.25em] text-gold">
                          {onlineRoomCode}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy('code')}
                          className="btn-game btn-gold py-2 text-xs flex items-center justify-center gap-1.5"
                        >
                          {copiedField === 'code' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedField === 'code' ? t.online.copied : t.online.copyCode}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy('link')}
                          className="btn-game btn-wood py-2 text-xs flex items-center justify-center gap-1.5"
                        >
                          {copiedField === 'link' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedField === 'link' ? t.online.copied : t.online.copyLink}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={goToMenu}
                        className="text-xs font-bold text-[#d9b98a]/80 hover:text-[#fff0c8] cursor-pointer"
                      >
                        {t.online.leaveRoom}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Online: Pending Draw / Undo / Rematch banner */}
            <AnimatePresence>
              {isOnline && (isIncomingPending || isOutgoingPending) && pendingAction && (
                <motion.div
                  key={`${pendingAction.type}-${pendingAction.createdAt}`}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-3 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-[380px] rounded-xl border-2 border-[#f0c25a] bg-[#3a130a]/95 px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.65)]"
                >
                  {isIncomingPending ? (
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#ffe39b]">
                        {pendingAction.type === 'draw'
                          ? t.online.pendingDrawReceived
                          : pendingAction.type === 'undo'
                          ? t.online.pendingUndoReceived
                          : t.online.pendingRematchReceived}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            online.sendAction(
                              pendingAction.type === 'draw'
                                ? 'accept_draw'
                                : pendingAction.type === 'undo'
                                ? 'accept_undo'
                                : 'accept_rematch'
                            )
                          }
                          className="btn-game btn-gold px-2.5 py-1 text-[11px]"
                        >
                          {t.online.accept}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            online.sendAction(
                              pendingAction.type === 'draw'
                                ? 'decline_draw'
                                : pendingAction.type === 'undo'
                                ? 'decline_undo'
                                : 'decline_rematch'
                            )
                          }
                          className="btn-game btn-wood px-2.5 py-1 text-[11px]"
                        >
                          {t.online.decline}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-xs font-bold text-[#f1dcb8]">
                      {t.online.pendingSent(pendingAction.type)}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* "CHIẾU!" stamp when a side is put in check */}
            <AnimatePresence>
              {currentInCheck && activeGameState === 'PLAYING' && (
                <motion.div
                  key={`check-${activeMoveHistory.length}`}
                  initial={{ opacity: 0, scale: 2.2, rotate: -18 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [2.2, 1, 1, 0.95], rotate: -12 }}
                  transition={{ duration: 1.5, times: [0, 0.18, 0.75, 1] }}
                  className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"
                >
                  <div className="seal px-6 py-3 flex items-center gap-3">
                    <span
                      className="text-5xl font-bold leading-none"
                      style={{ fontFamily: 'var(--font-hanzi), serif' }}
                    >
                      將
                    </span>
                    <span className="font-display text-3xl font-bold tracking-widest">{t.checkBanner}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Illegal move toast */}
            <AnimatePresence>
              {activeError && (
                <motion.div
                  key={activeError.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.18 }}
                  className="absolute left-1/2 -translate-x-1/2 bottom-[6%] z-40 w-[86%] max-w-[420px]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveError(null)}
                    className="w-full text-left rounded-xl px-4 py-2.5 bg-[#2a0e07]/95 border-2 border-[#e24a3a] shadow-[0_10px_30px_rgba(0,0,0,0.6)] cursor-pointer"
                  >
                    <p className="text-sm font-bold text-[#ffb4a6]">✕ {activeError.title}</p>
                    <p className="text-xs text-[#f1dcb8] leading-snug mt-0.5">{activeError.reason}</p>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {renderPlate(bottomSide, 'lg:hidden board-size mx-auto mt-1')}
        </section>

        {/* Side panel */}
        <section className="w-full lg:w-[280px] xl:w-[300px] shrink-0 flex flex-col">
          {isOnline && onlineRoomCode && (
            <div className="mb-2 rounded-xl border border-[#c9993f]/40 bg-[#2a0e07]/85 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold tracking-[0.18em] text-[#d9b98a]/80">
                  {t.online.roomCodeLabel}
                </span>
                <span className="font-mono text-sm font-extrabold tracking-widest text-gold">
                  {onlineRoomCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="btn-game btn-wood px-2.5 py-1 text-[11px] flex items-center gap-1"
              >
                {copiedField === 'link' ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Link2 className="w-3 h-3" />
                )}
                <span>{copiedField === 'link' ? t.online.copied : t.online.copyLink}</span>
              </button>
            </div>
          )}
          {activeGameState === 'GAME_OVER' && activeGameResult && localizedResult && !showResultModal && (
            <div className="mb-3 rounded-xl border-2 border-[#f0c25a] bg-[#3a130a] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-gold truncate">{localizedResult.headline}</p>
                {localizedResult.detail && (
                  <p className="text-xs text-[#d9b98a] truncate">{localizedResult.detail}</p>
                )}
              </div>
              {isOnline ? (
                <button
                  type="button"
                  onClick={() =>
                    online.sendAction(
                      isIncomingPending && pendingAction?.type === 'rematch'
                        ? 'accept_rematch'
                        : 'request_rematch'
                    )
                  }
                  disabled={isOutgoingPending && pendingAction?.type === 'rematch'}
                  className="btn-game btn-gold px-3 py-1.5 text-xs shrink-0"
                >
                  {t.online.rematch}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => resetMatch()}
                  className="btn-game btn-gold px-3 py-1.5 text-xs"
                >
                  {t.newGame}
                </button>
              )}
            </div>
          )}
          <GamePanel
            mode={mode}
            aiSpeed={aiSpeed}
            isPaused={isPaused}
            isAIThinking={isAIThinking}
            isGameOver={activeGameState === 'GAME_OVER' || (isOnline && online.room?.status !== 'playing')}
            moveHistory={activeMoveHistory}
            canUndo={
              isOnline
                ? onlineMySide === 'red'
                  ? activeMoveHistory.length >= 1
                  : activeMoveHistory.length >= 2
                : undoStack.length > 0
            }
            language={language}
            onUndo={handleUndo}
            onHint={handleHint}
            onOfferDraw={handleOfferDraw}
            hasPendingAction={Boolean(pendingAction)}
            onFlipBoard={handleFlipBoard}
            onResign={handleResign}
            onChangeAiSpeed={setAiSpeed}
            onTogglePause={handleTogglePause}
            onStepAIMove={handleStepAIMove}
          />
        </section>
      </main>

      {/* Game Over modal */}
      <AnimatePresence>
        {activeGameState === 'GAME_OVER' && activeGameResult && showResultModal && resultView && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-result-title"
          >
            <motion.div
              initial={{ scale: 0.7, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="panel-lacquer relative w-full max-w-sm px-6 pt-16 pb-6 text-center"
            >
              {/* Big seal glyph */}
              <div
                className={`absolute left-1/2 -top-12 -translate-x-1/2 w-24 h-24 rounded-2xl flex items-center justify-center rotate-[-8deg] border-4 border-double ${
                  resultView.tone === 'red'
                    ? 'bg-[#b3261b] border-[#ffe7b0] text-[#fff3e0]'
                    : resultView.tone === 'gold'
                    ? 'bg-[#e0a93a] border-[#fff3d0] text-[#4a2006]'
                    : 'bg-[#2a1d14] border-[#c9993f] text-[#f1e4c9]'
                } shadow-[0_12px_30px_rgba(0,0,0,0.6)]`}
              >
                <span
                  className="text-6xl font-bold leading-none"
                  style={{ fontFamily: 'var(--font-hanzi), serif' }}
                >
                  {resultView.glyph}
                </span>
              </div>

              <h2
                id="game-result-title"
                className="font-display text-4xl font-bold tracking-[0.12em] text-gold"
              >
                {resultView.title}
              </h2>
              {localizedResult && (
                <>
                  <p className="mt-2 text-sm font-bold text-[#f1dcb8]">{localizedResult.headline}</p>
                  {localizedResult.detail && (
                    <p className="mt-1 text-xs text-[#d9b98a] leading-relaxed">{localizedResult.detail}</p>
                  )}
                </>
              )}

              <div className="mt-5 grid grid-cols-3 gap-2">
                {[
                  { k: t.movesStat, v: String(activeMoveHistory.length) },
                  { k: t.redStat, v: formatClock(activeClock.red) },
                  { k: t.blackStat, v: formatClock(activeClock.black) },
                ].map((s) => (
                  <div key={s.k} className="rounded-lg bg-black/30 border border-[#c9993f]/30 py-2">
                    <p className="text-[11px] text-[#d9b98a]/80">{s.k}</p>
                    <p className="font-mono font-bold text-lg tabular-nums text-[#fff0c8]">{s.v}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" onClick={goToMenu} className="btn-game btn-wood py-3 text-base">
                  {t.toLobby}
                </button>
                {isOnline ? (
                  <button
                    type="button"
                    onClick={() =>
                      online.sendAction(
                        isIncomingPending && pendingAction?.type === 'rematch'
                          ? 'accept_rematch'
                          : 'request_rematch'
                      )
                    }
                    disabled={isOutgoingPending && pendingAction?.type === 'rematch'}
                    className="btn-game btn-gold py-3 text-base disabled:opacity-60"
                  >
                    {isOutgoingPending && pendingAction?.type === 'rematch'
                      ? t.online.rematchSent
                      : isIncomingPending && pendingAction?.type === 'rematch'
                      ? `${t.online.accept} ${t.online.rematch}`
                      : t.online.rematch}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => resetMatch()}
                    className="btn-game btn-gold py-3 text-base"
                  >
                    {t.newGame}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="mt-4 text-xs font-bold text-[#d9b98a] hover:text-[#fff0c8] underline-offset-4 hover:underline cursor-pointer"
              >
                {t.inspectBoard}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
