'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, serverTimestamp, set } from 'firebase/database';
import {
  getFirebaseClientDb,
  isFirebaseClientConfigured,
} from '@/lib/online/firebase-client';
import {
  getOrCreateGuestIdentity,
  setActiveRoomCode,
} from '@/lib/online/guest-identity';
import {
  normalizeMoves,
  ReplayedOnlineGame,
  replayOnlineMoves,
} from '@/lib/xiangqi/online-replay';
import { soundEngine } from '@/lib/xiangqi/sound';
import { OnlineMovePayload, OnlineRoomState, Position, Side } from '@/lib/xiangqi/types';

export type OnlineActionName =
  | 'resign'
  | 'claim_timeout'
  | 'claim_abandon'
  | 'leave_room'
  | 'offer_draw'
  | 'accept_draw'
  | 'decline_draw'
  | 'request_undo'
  | 'accept_undo'
  | 'decline_undo'
  | 'request_rematch'
  | 'accept_rematch'
  | 'decline_rematch';

export interface UseOnlineRoomResult {
  room: OnlineRoomState | null;
  replayed: ReplayedOnlineGame;
  mySide: Side | null;
  loading: boolean;
  submitting: boolean;
  errorCode: string | null;
  isConnected: boolean;
  opponentDisconnectSec: number | null;
  clockSec: { red: number; black: number };
  submitMove: (
    from: Position,
    to: Position
  ) => Promise<{ ok: boolean; error?: string; title?: string; reason?: string }>;
  sendAction: (
    action: OnlineActionName
  ) => Promise<{ ok: boolean; nextRoomCode?: string; error?: string }>;
}

interface OptimisticMoveEntry {
  move: OnlineMovePayload;
  baseMoveCount: number;
}

function computeClockSec(room: OnlineRoomState | null, now: number): { red: number; black: number } {
  if (!room) return { red: 0, black: 0 };
  const baseRed = room.clockMs?.red ?? room.timeControlSec * 1000;
  const baseBlack = room.clockMs?.black ?? room.timeControlSec * 1000;
  if (room.status !== 'playing') {
    return {
      red: Math.ceil(baseRed / 1000),
      black: Math.ceil(baseBlack / 1000),
    };
  }
  const anchor = room.lastMoveAt ?? room.startedAt ?? now;
  const elapsed = Math.max(0, now - anchor);
  const redMs = room.turn === 'red' ? Math.max(0, baseRed - elapsed) : baseRed;
  const blackMs = room.turn === 'black' ? Math.max(0, baseBlack - elapsed) : baseBlack;
  return {
    red: Math.ceil(redMs / 1000),
    black: Math.ceil(blackMs / 1000),
  };
}

export function useOnlineRoom(roomCode: string | null): UseOnlineRoomResult {
  const [room, setRoom] = useState<OnlineRoomState | null>(null);
  const [mySide, setMySide] = useState<Side | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(roomCode));
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [optimistic, setOptimistic] = useState<OptimisticMoveEntry | null>(null);
  const [clockSec, setClockSec] = useState<{ red: number; black: number }>({ red: 0, black: 0 });
  const [opponentDisconnectSec, setOpponentDisconnectSec] = useState<number | null>(null);

  const prevMoveCountRef = useRef<number>(-1);
  const prevStatusRef = useRef<string | null>(null);
  const timeoutClaimedRef = useRef<boolean>(false);
  const abandonClaimedRef = useRef<boolean>(false);
  const roomRefLatest = useRef<OnlineRoomState | null>(null);
  const mySideRefLatest = useRef<Side | null>(null);

  roomRefLatest.current = room;
  mySideRefLatest.current = mySide;

  // Join or reconnect room via authoritative API
  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      setMySide(null);
      setOptimistic(null);
      setLoading(false);
      setErrorCode(null);
      return;
    }

    if (!isFirebaseClientConfigured()) {
      setErrorCode('FIREBASE_NOT_CONFIGURED');
      setLoading(false);
      return;
    }

    let cancelled = false;
    prevMoveCountRef.current = -1;
    prevStatusRef.current = null;
    timeoutClaimedRef.current = false;
    setRoom(null);
    setMySide(null);
    setOptimistic(null);
    setLoading(true);
    setErrorCode(null);

    const identity = getOrCreateGuestIdentity();

    fetch(`/api/online/rooms/${encodeURIComponent(roomCode)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: identity.id,
        playerToken: identity.token,
        playerName: identity.name,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setErrorCode(data.error || 'JOIN_FAILED');
          setLoading(false);
          return;
        }
        setMySide(data.side as Side);
        setActiveRoomCode(roomCode);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorCode('NETWORK_ERROR');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  // Subscribe to Firebase RTDB room updates
  useEffect(() => {
    if (!roomCode) return;
    const db = getFirebaseClientDb();
    if (!db) return;

    const roomRef = ref(db, `rooms/${roomCode}`);
    const unsubRoom = onValue(
      roomRef,
      (snap) => {
        const val = snap.val() as OnlineRoomState | null;
        if (!val) {
          setRoom(null);
          setErrorCode((prev) => prev ?? 'ROOM_NOT_FOUND');
        } else {
          setRoom(val);
          setClockSec(computeClockSec(val, Date.now()));
          // Reconcile optimistic move once server confirms, undoes, or ends game
          const serverCount = normalizeMoves(val.moves).length;
          setOptimistic((prev) => {
            if (!prev) return null;
            if (serverCount !== prev.baseMoveCount || val.status !== 'playing') {
              return null;
            }
            return prev;
          });
          if (val.status === 'finished') {
            setActiveRoomCode(null);
          }
        }
        setLoading(false);
      },
      () => {
        setErrorCode('FIREBASE_READ_ERROR');
        setLoading(false);
      }
    );

    return () => {
      unsubRoom();
    };
  }, [roomCode]);

  // Presence tracking via Firebase .info/connected + onDisconnect
  useEffect(() => {
    if (!roomCode || !mySide) return;
    const db = getFirebaseClientDb();
    if (!db) return;

    const connectedRef = ref(db, '.info/connected');
    const presenceRef = ref(db, `rooms/${roomCode}/presence/${mySide}`);

    const unsubConn = onValue(connectedRef, (snap) => {
      const connected = Boolean(snap.val());
      setIsConnected(connected);
      if (connected) {
        onDisconnect(presenceRef)
          .set({ online: false, lastSeen: serverTimestamp() })
          .then(() => {
            set(presenceRef, { online: true, lastSeen: serverTimestamp() }).catch(() => {});
          })
          .catch(() => {});
      }
    });

    return () => {
      unsubConn();
      set(presenceRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
    };
  }, [roomCode, mySide]);

  // Effective move list = confirmed server moves + local optimistic move (0ms latency)
  const effectiveMoves = useMemo(() => {
    const serverMoves = normalizeMoves(room?.moves);
    if (optimistic && serverMoves.length === optimistic.baseMoveCount) {
      return [...serverMoves, optimistic.move];
    }
    return serverMoves;
  }, [room?.moves, optimistic]);

  // Deterministic board state derived from effectiveMoves
  const replayed = useMemo(() => replayOnlineMoves(effectiveMoves), [effectiveMoves]);

  // Play sound effects on moves or game completion (deduplicated between optimistic & server echo)
  useEffect(() => {
    if (!room) return;
    const count = replayed.moveHistory.length;

    if (prevMoveCountRef.current === -1) {
      prevMoveCountRef.current = count;
      prevStatusRef.current = room.status;
      return;
    }

    if (room.status === 'finished' && prevStatusRef.current !== 'finished') {
      const won = Boolean(mySide && room.result?.winner === mySide);
      soundEngine.playGameOver(won);
    } else if (count > prevMoveCountRef.current) {
      const latest = replayed.moveHistory[count - 1];
      if (latest.gaveCheck) soundEngine.playCheck();
      else if (latest.captured) soundEngine.playCapture();
      else soundEngine.playMove();
    }

    prevMoveCountRef.current = count;
    prevStatusRef.current = room.status;
  }, [room, replayed.moveHistory, mySide]);

  const sendAction = useCallback(
    async (action: OnlineActionName) => {
      if (!roomCode) return { ok: false, error: 'NO_ROOM' };
      const identity = getOrCreateGuestIdentity();
      try {
        const res = await fetch(`/api/online/rooms/${encodeURIComponent(roomCode)}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: identity.id,
            playerToken: identity.token,
            action,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'ACTION_FAILED' };
        return { ok: true, nextRoomCode: data.nextRoomCode as string | undefined };
      } catch {
        return { ok: false, error: 'NETWORK_ERROR' };
      }
    },
    [roomCode]
  );

  // Delta-only clock ticker: only triggers React state update when displayed seconds actually change (max 1Hz)
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    // Reset timeout claim flag whenever a new move/turn starts
    timeoutClaimedRef.current = false;

    const tick = () => {
      const currentRoom = roomRefLatest.current;
      if (!currentRoom || currentRoom.status !== 'playing') return;
      const next = computeClockSec(currentRoom, Date.now());
      setClockSec((prev) =>
        prev.red === next.red && prev.black === next.black ? prev : next
      );

      // Auto-claim timeout when active player's clock reaches 0
      const activeSec = next[currentRoom.turn];
      if (activeSec <= 0 && mySideRefLatest.current && !timeoutClaimedRef.current) {
        timeoutClaimedRef.current = true;
        sendAction('claim_timeout').then((res) => {
          if (!res.ok) {
            setTimeout(() => {
              timeoutClaimedRef.current = false;
            }, 1000);
          }
        });
      }
    };

    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room?.status, room?.lastMoveAt, room?.turn, sendAction]);

  // Opponent disconnect grace countdown (45s) -> auto-claim abandon win
  const oppSide: Side | null = mySide ? (mySide === 'red' ? 'black' : 'red') : null;
  const oppPresence = oppSide ? room?.presence?.[oppSide] : null;
  const oppOffline = Boolean(
    room?.status === 'playing' && oppSide && oppPresence && oppPresence.online === false
  );
  const oppLastSeen = typeof oppPresence?.lastSeen === 'number' ? oppPresence.lastSeen : null;

  useEffect(() => {
    if (!oppOffline) {
      abandonClaimedRef.current = false;
      setOpponentDisconnectSec(null);
      return;
    }

    const GRACE_SEC = 45;
    const anchor = oppLastSeen ?? Date.now();

    const update = () => {
      const elapsedSec = Math.floor(Math.max(0, Date.now() - anchor) / 1000);
      const remaining = Math.max(0, GRACE_SEC - elapsedSec);
      setOpponentDisconnectSec((prev) => (prev === remaining ? prev : remaining));

      if (remaining === 0 && !abandonClaimedRef.current) {
        abandonClaimedRef.current = true;
        sendAction('claim_abandon').then((res) => {
          if (!res.ok) {
            setTimeout(() => {
              abandonClaimedRef.current = false;
            }, 2000);
          }
        });
      }
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [oppOffline, oppLastSeen, sendAction]);

  const submitMove = useCallback(
    async (from: Position, to: Position) => {
      if (!roomCode) return { ok: false, error: 'NO_ROOM' };
      const identity = getOrCreateGuestIdentity();
      const currentRoom = roomRefLatest.current;
      const side = mySideRefLatest.current;
      const baseCount = normalizeMoves(currentRoom?.moves).length;

      // Apply optimistic move immediately for 0ms perceived latency
      if (side) {
        setOptimistic({
          baseMoveCount: baseCount,
          move: { from, to, side, at: Date.now() },
        });
      }

      setSubmitting(true);
      try {
        const res = await fetch(`/api/online/rooms/${encodeURIComponent(roomCode)}/move`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: identity.id,
            playerToken: identity.token,
            from,
            to,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          // Roll back optimistic move on server rejection
          setOptimistic(null);
          return {
            ok: false,
            error: data.error || 'MOVE_FAILED',
            title: data.title,
            reason: data.reason,
          };
        }
        return { ok: true };
      } catch {
        setOptimistic(null);
        return { ok: false, error: 'NETWORK_ERROR' };
      } finally {
        setSubmitting(false);
      }
    },
    [roomCode]
  );

  return {
    room,
    replayed,
    mySide,
    loading,
    submitting,
    errorCode,
    isConnected,
    opponentDisconnectSec,
    clockSec,
    submitMove,
    sendAction,
  };
}
