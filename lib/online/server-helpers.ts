import { Database } from 'firebase-admin/database';
import {
  OnlineRoomState,
  PreferredSide,
  Side,
  TimeControlOption,
} from '@/lib/xiangqi/types';
import { generateRoomCode } from './firebase-admin';

export const VALID_TIME_CONTROLS: TimeControlOption[] = [300, 600, 900];

export function sanitizeTimeControl(raw: unknown): TimeControlOption {
  const n = Number(raw);
  if (n === 300 || n === 600 || n === 900) return n;
  return 600;
}

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Kỳ Thủ';
  const cleaned = raw.trim().slice(0, 24);
  return cleaned || 'Kỳ Thủ';
}

export function resolveInitialSide(preferred: unknown): Side {
  if (preferred === 'red' || preferred === 'black') return preferred;
  return Math.random() < 0.5 ? 'red' : 'black';
}

const VALID_CACHE_MAX = 2000;
// Maps `${code}:${playerId}` -> { side, token } so repeated moves skip Firebase auth round-trips
const playerAuthCache = new Map<string, { side: Side; token: string }>();

let lastCleanupAt = 0;
const CLEANUP_THROTTLE_MS = 5 * 60 * 1000; // run at most once per 5 minutes
const FINISHED_ROOM_TTL_MS = 15 * 60 * 1000; // 15 minutes after finish
const WAITING_ROOM_TTL_MS = 15 * 60 * 1000; // 15 minutes abandoned waiting room
const STALE_PLAYING_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours inactive playing room

export async function deleteRoom(db: Database, code: string): Promise<void> {
  await Promise.all([
    db.ref(`rooms/${code}`).remove(),
    db.ref(`roomSecrets/${code}`).remove(),
  ]);
  for (const key of Array.from(playerAuthCache.keys())) {
    if (key.startsWith(`${code}:`)) {
      playerAuthCache.delete(key);
    }
  }
}

/**
 * Throttled background cleanup of expired/abandoned rooms so RTDB stays lean.
 */
export function triggerExpiredRoomCleanup(db: Database): void {
  const now = Date.now();
  if (now - lastCleanupAt < CLEANUP_THROTTLE_MS) return;
  lastCleanupAt = now;

  db.ref('rooms')
    .get()
    .then(async (snap) => {
      if (!snap.exists()) return;
      const rooms = snap.val() as Record<string, OnlineRoomState>;
      const toDelete: string[] = [];

      for (const [code, room] of Object.entries(rooms)) {
        if (!room) continue;
        const lastActivity =
          room.finishedAt ?? room.lastMoveAt ?? room.startedAt ?? room.createdAt ?? 0;

        if (room.status === 'finished' && now - lastActivity > FINISHED_ROOM_TTL_MS) {
          toDelete.push(code);
        } else if (room.status === 'waiting' && now - (room.createdAt ?? 0) > WAITING_ROOM_TTL_MS) {
          toDelete.push(code);
        } else if (room.status === 'playing' && now - lastActivity > STALE_PLAYING_TTL_MS) {
          toDelete.push(code);
        }
      }

      if (toDelete.length > 0) {
        await Promise.all(toDelete.map((code) => deleteRoom(db, code)));
      }
    })
    .catch(() => {
      // ignore background cleanup errors
    });
}

export function cachePlayerAuth(code: string, playerId: string, side: Side, token: string): void {
  if (playerAuthCache.size >= VALID_CACHE_MAX) {
    const firstKey = playerAuthCache.keys().next().value;
    if (firstKey) playerAuthCache.delete(firstKey);
  }
  playerAuthCache.set(`${code}:${playerId}`, { side, token });
}

export async function verifyPlayerToken(
  db: Database,
  code: string,
  side: Side,
  token: string
): Promise<boolean> {
  if (!token) return false;
  const snap = await db.ref(`roomSecrets/${code}/${side}`).get();
  return snap.exists() && snap.val() === token;
}

/**
 * Fast player authentication: 0ms in-memory cache hit on moves 2..N,
 * or 1 parallel Firebase fetch on cold start / cache miss.
 */
export async function authenticateRoomPlayer(
  db: Database,
  code: string,
  playerId: string,
  playerToken: string
): Promise<{ ok: true; side: Side } | { ok: false; status: number; error: string }> {
  const cacheKey = `${code}:${playerId}`;
  const cached = playerAuthCache.get(cacheKey);
  if (cached) {
    if (cached.token === playerToken) {
      return { ok: true, side: cached.side };
    }
    return { ok: false, status: 403, error: 'UNAUTHORIZED' };
  }

  const [playersSnap, secretsSnap] = await Promise.all([
    db.ref(`rooms/${code}/players`).get(),
    db.ref(`roomSecrets/${code}`).get(),
  ]);

  if (!playersSnap.exists()) {
    return { ok: false, status: 404, error: 'ROOM_NOT_FOUND' };
  }

  const players = playersSnap.val() as OnlineRoomState['players'];
  const side: Side | null =
    players?.red?.id === playerId
      ? 'red'
      : players?.black?.id === playerId
        ? 'black'
        : null;

  if (!side) {
    return { ok: false, status: 403, error: 'NOT_A_PLAYER' };
  }

  const secrets = (secretsSnap.val() ?? {}) as Partial<Record<Side, string>>;
  const expectedToken = secrets[side];
  if (!expectedToken || expectedToken !== playerToken) {
    return { ok: false, status: 403, error: 'UNAUTHORIZED' };
  }

  cachePlayerAuth(code, playerId, side, expectedToken);
  return { ok: true, side };
}

export function findPlayerSide(room: OnlineRoomState, playerId: string): Side | null {
  if (room.players?.red?.id === playerId) return 'red';
  if (room.players?.black?.id === playerId) return 'black';
  return null;
}

export async function allocateUniqueRoomCode(db: Database): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateRoomCode(6);
    const snap = await db.ref(`rooms/${code}`).get();
    if (!snap.exists()) return code;
  }
  return generateRoomCode(8);
}

export async function createWaitingRoom(
  db: Database,
  params: {
    playerId: string;
    playerToken: string;
    playerName: string;
    preferredSide?: PreferredSide;
    timeControlSec: TimeControlOption;
  }
): Promise<{ code: string; side: Side; room: OnlineRoomState }> {
  const code = await allocateUniqueRoomCode(db);
  const side = resolveInitialSide(params.preferredSide);
  const now = Date.now();
  const initialMs = params.timeControlSec * 1000;

  const room: OnlineRoomState = {
    code,
    status: 'waiting',
    timeControlSec: params.timeControlSec,
    createdAt: now,
    startedAt: null,
    lastMoveAt: null,
    turn: 'red',
    players: {
      red:
        side === 'red'
          ? { id: params.playerId, name: params.playerName, joinedAt: now }
          : null,
      black:
        side === 'black'
          ? { id: params.playerId, name: params.playerName, joinedAt: now }
          : null,
    },
    presence: {
      red: side === 'red' ? { online: true, lastSeen: now } : null,
      black: side === 'black' ? { online: true, lastSeen: now } : null,
    },
    clockMs: {
      red: initialMs,
      black: initialMs,
    },
    moves: [],
    pendingAction: null,
    result: null,
    nextRoomCode: null,
  };

  await Promise.all([
    db.ref(`rooms/${code}`).set(room),
    db.ref(`roomSecrets/${code}/${side}`).set(params.playerToken),
  ]);

  cachePlayerAuth(code, params.playerId, side, params.playerToken);
  triggerExpiredRoomCleanup(db);

  return { code, side, room };
}
