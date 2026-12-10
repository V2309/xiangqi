'use client';

import React, { useEffect, useRef, useState } from 'react';
import { get, onValue, ref } from 'firebase/database';
import { Loader2, Play, PlusCircle, Swords, Users } from 'lucide-react';
import {
  getFirebaseClientDb,
  isFirebaseClientConfigured,
} from '@/lib/online/firebase-client';
import {
  getActiveRoomCode,
  getOrCreateGuestIdentity,
  saveGuestName,
  setActiveRoomCode,
} from '@/lib/online/guest-identity';
import { STRINGS } from '@/lib/xiangqi/i18n';
import {
  Language,
  OnlineRoomState,
  PreferredSide,
  TimeControlOption,
} from '@/lib/xiangqi/types';

interface OnlineLobbyPanelProps {
  language: Language;
  onEnterOnlineRoom: (code: string) => void;
}

const TIME_OPTIONS: TimeControlOption[] = [300, 600, 900];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-2">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#c9993f]/70" />
      <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#f0c25a]">
        {children}
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#c9993f]/70" />
    </div>
  );
}

export default function OnlineLobbyPanel({
  language,
  onEnterOnlineRoom,
}: OnlineLobbyPanelProps) {
  const t = STRINGS[language];
  const [name, setName] = useState<string>('');
  const [timeControl, setTimeControl] = useState<TimeControlOption>(600);
  const [preferredSide, setPreferredSide] = useState<PreferredSide>('random');
  const [joinCode, setJoinCode] = useState<string>('');
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [busy, setBusy] = useState<'create' | 'matchmaking' | null>(null);
  const [waitingMatchCode, setWaitingMatchCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const firebaseReady = isFirebaseClientConfigured();

  const searchUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const id = getOrCreateGuestIdentity();
    setName(id.name);

    const savedRoom = getActiveRoomCode();
    if (!savedRoom) return;

    const db = getFirebaseClientDb();
    if (!db) {
      setActiveRoom(savedRoom);
      return;
    }

    // Verify room still exists and is actively playing before showing "Rejoin"
    let cancelled = false;
    get(ref(db, `rooms/${savedRoom}`))
      .then((snap) => {
        if (cancelled) return;
        const val = snap.val() as OnlineRoomState | null;
        if (val && val.status === 'playing') {
          setActiveRoom(savedRoom);
        } else {
          setActiveRoomCode(null);
          setActiveRoom(null);
        }
      })
      .catch(() => {
        if (!cancelled) setActiveRoom(savedRoom);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (searchUnsubRef.current) {
        searchUnsubRef.current();
        searchUnsubRef.current = null;
      }
    };
  }, []);

  const persistIdentity = () => saveGuestName(name);

  const handleCreateRoom = async () => {
    setErrorMsg(null);
    setBusy('create');
    try {
      const identity = persistIdentity();
      const res = await fetch('/api/online/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: identity.id,
          playerToken: identity.token,
          playerName: identity.name,
          preferredSide,
          timeControlSec: timeControl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.code) {
        setErrorMsg(
          data.error === 'FIREBASE_NOT_CONFIGURED'
            ? t.online.firebaseNotConfigured
            : data.error || 'CREATE_FAILED'
        );
        return;
      }
      onEnterOnlineRoom(data.code as string);
    } catch {
      setErrorMsg('NETWORK_ERROR');
    } finally {
      setBusy(null);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4) return;
    persistIdentity();
    onEnterOnlineRoom(cleaned);
  };

  const handleCancelSearch = async () => {
    if (searchUnsubRef.current) {
      searchUnsubRef.current();
      searchUnsubRef.current = null;
    }
    setBusy(null);
    setWaitingMatchCode(null);
    const identity = getOrCreateGuestIdentity();
    await fetch('/api/online/matchmaking', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: identity.id,
        timeControlSec: timeControl,
      }),
    }).catch(() => {});
  };

  const handleQuickMatch = async () => {
    setErrorMsg(null);
    setBusy('matchmaking');
    try {
      const identity = persistIdentity();
      const res = await fetch('/api/online/matchmaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: identity.id,
          playerToken: identity.token,
          playerName: identity.name,
          timeControlSec: timeControl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.roomCode) {
        setBusy(null);
        setErrorMsg(
          data.error === 'FIREBASE_NOT_CONFIGURED'
            ? t.online.firebaseNotConfigured
            : data.error || 'MATCHMAKING_FAILED'
        );
        return;
      }

      if (data.matched) {
        setBusy(null);
        onEnterOnlineRoom(data.roomCode as string);
        return;
      }

      const code = data.roomCode as string;
      setWaitingMatchCode(code);

      const db = getFirebaseClientDb();
      if (!db) {
        // Fallback: jump straight to waiting room if client DB unavailable
        setBusy(null);
        onEnterOnlineRoom(code);
        return;
      }

      const roomRef = ref(db, `rooms/${code}`);
      searchUnsubRef.current = onValue(roomRef, (snap) => {
        const val = snap.val() as OnlineRoomState | null;
        if (val && val.status === 'playing') {
          if (searchUnsubRef.current) {
            searchUnsubRef.current();
            searchUnsubRef.current = null;
          }
          setBusy(null);
          setWaitingMatchCode(null);
          onEnterOnlineRoom(code);
        }
      });
    } catch {
      setBusy(null);
      setErrorMsg('NETWORK_ERROR');
    }
  };

  return (
    <div className="space-y-4">
      {!firebaseReady && (
        <div className="rounded-lg border border-[#e24a3a]/70 bg-[#2a0e07]/90 px-3 py-2 text-xs text-[#ffb4a6] leading-snug">
          {t.online.firebaseNotConfigured}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#e24a3a] bg-[#2a0e07]/90 px-3 py-2 text-xs text-[#ffb4a6] font-semibold">
          ✕ {errorMsg}
        </div>
      )}

      {activeRoom && (
        <button
          type="button"
          onClick={() => {
            persistIdentity();
            onEnterOnlineRoom(activeRoom);
          }}
          className="btn-game btn-gold w-full py-2.5 text-sm flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{t.online.resumeActiveRoom(activeRoom)}</span>
        </button>
      )}

      {/* Display name */}
      <div>
        <SectionTitle>{t.online.displayName}</SectionTitle>
        <input
          type="text"
          maxLength={24}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => persistIdentity()}
          placeholder={t.online.namePlaceholder}
          className="w-full rounded-lg border border-[#c9993f]/50 bg-black/35 px-3 py-2 text-sm font-bold text-[#fff0c8] placeholder:text-[#d9b98a]/40 focus:border-[#f0c25a] focus:outline-none"
        />
      </div>

      {/* Time control */}
      <div>
        <SectionTitle>{t.online.timeControl}</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {TIME_OPTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={busy !== null}
              data-active={timeControl === sec}
              onClick={() => setTimeControl(sec)}
              className="chip !py-2 text-xs sm:text-sm"
            >
              {t.online.minutes(sec / 60)}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Match */}
      {busy === 'matchmaking' ? (
        <div className="rounded-xl border border-[#f0c25a]/60 bg-[#3a150c]/90 p-3.5 text-center space-y-2.5">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#ffe39b]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t.online.searchingMatch}</span>
          </div>
          {waitingMatchCode && (
            <p className="text-[11px] font-mono text-[#d9b98a]/80">
              {t.online.roomCodeLabel}: {waitingMatchCode}
            </p>
          )}
          <button
            type="button"
            onClick={handleCancelSearch}
            className="btn-game btn-wood px-4 py-1.5 text-xs"
          >
            {t.online.cancelSearch}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy !== null}
          onClick={handleQuickMatch}
          className="btn-game btn-gold w-full py-3.5 text-base flex items-center justify-center gap-2"
        >
          <Swords className="w-5 h-5" />
          <span>{t.online.quickMatch}</span>
        </button>
      )}

      {/* Create Room */}
      <div className="pt-1 space-y-2">
        <SectionTitle>{t.online.createRoom}</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {(['red', 'random', 'black'] as PreferredSide[]).map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy !== null}
              data-active={preferredSide === s}
              onClick={() => setPreferredSide(s)}
              className="chip !py-1.5 text-xs"
            >
              {s === 'red' ? t.redSide : s === 'black' ? t.blackSide : t.online.sideRandom}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy !== null}
          onClick={handleCreateRoom}
          className="btn-game btn-red w-full py-3 text-sm sm:text-base flex items-center justify-center gap-2"
        >
          {busy === 'create' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <PlusCircle className="w-4 h-4" />
          )}
          <span>{t.online.createRoom}</span>
        </button>
      </div>

      {/* Join by code */}
      <form onSubmit={handleJoinRoom} className="pt-1 space-y-2">
        <SectionTitle>{t.online.joinRoom}</SectionTitle>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={8}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder={t.online.roomCodePlaceholder}
            className="flex-1 min-w-0 rounded-lg border border-[#c9993f]/50 bg-black/35 px-3 py-2 font-mono text-sm font-bold tracking-widest text-[#fff0c8] uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-[#d9b98a]/40 focus:border-[#f0c25a] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy !== null || joinCode.trim().length < 4}
            className="btn-game btn-wood px-4 py-2 text-sm flex items-center gap-1.5 shrink-0 disabled:opacity-45"
          >
            <Users className="w-4 h-4" />
            <span>{t.online.enterRoom}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
