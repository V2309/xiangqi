import { cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { Database, getDatabase } from 'firebase-admin/database';

let adminApp: App | null = null;
let adminDb: Database | null = null;

export function isFirebaseAdminConfigured(): boolean {
  const databaseURL =
    process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY &&
      databaseURL
  );
}

export function getFirebaseAdminDb(): Database {
  if (adminDb) return adminDb;

  if (!isFirebaseAdminConfigured()) {
    throw new Error(
      'FIREBASE_NOT_CONFIGURED: Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, or FIREBASE_DATABASE_URL.'
    );
  }

  const databaseURL =
    process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;

  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
  } else {
    const privateKey = process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n');
    adminApp = initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID!,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
        privateKey,
      }),
      databaseURL,
    });
  }

  adminDb = getDatabase(adminApp);
  return adminDb;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
