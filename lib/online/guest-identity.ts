'use client';

export interface GuestIdentity {
  id: string;
  token: string;
  name: string;
}

const STORAGE_KEY = 'xiangqi_guest_identity_v1';
const ACTIVE_ROOM_KEY = 'xiangqi_active_room_v1';

function randomHex(bytes: number): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let out = '';
  for (let i = 0; i < bytes * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${randomHex(4)}-${randomHex(2)}-${randomHex(2)}-${randomHex(2)}-${randomHex(6)}`;
}

export function getOrCreateGuestIdentity(): GuestIdentity {
  if (typeof window === 'undefined') {
    return { id: 'ssr-guest', token: 'ssr-token', name: 'Kỳ Thủ' };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestIdentity>;
      if (parsed.id && parsed.token && parsed.name) {
        return { id: parsed.id, token: parsed.token, name: parsed.name };
      }
    }
  } catch {
    // ignore storage errors
  }

  const suffix = Math.floor(1000 + Math.random() * 9000);
  const identity: GuestIdentity = {
    id: generateUUID(),
    token: randomHex(24),
    name: `Kỳ Thủ ${suffix}`,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // ignore storage errors
  }

  return identity;
}

export function saveGuestName(name: string): GuestIdentity {
  const current = getOrCreateGuestIdentity();
  const trimmed = name.trim().slice(0, 24) || current.name;
  const updated: GuestIdentity = { ...current, name: trimmed };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  return updated;
}

export function getActiveRoomCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_ROOM_KEY);
  } catch {
    return null;
  }
}

export function setActiveRoomCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (code) window.localStorage.setItem(ACTIVE_ROOM_KEY, code);
    else window.localStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // ignore
  }
}
