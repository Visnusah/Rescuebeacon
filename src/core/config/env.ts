/**
 * Central typed runtime configuration for the mobile client.
 *
 * Auth mode comes from `.env.local` (EXPO_PUBLIC_AUTH_MODE=firebase + the Firebase web config).
 * Without it the app stays in the offline demo mode, so tests and fresh clones keep working.
 * EXPO_PUBLIC_* values are inlined into the bundle: only put public identifiers here — never
 * database passwords or storage keys (those live in apps/api/.env).
 */
const firebase = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

const firebaseConfigured = Boolean(firebase.apiKey && firebase.projectId && firebase.appId);

export const APP_CONFIG = {
  appName: 'RescueBeacon',
  tagline: 'Every checkpoint, a lifeline.',
  authMode: (process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase' && firebaseConfigured
    ? 'firebase'
    : 'demo') as 'demo' | 'firebase',
  firebase,
  google: {
    /** OAuth client of type iOS from the same Google project as Firebase. Public, not a secret. */
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    /** The project's web client. Android asks for a token made out to it; useless on iPhone. */
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  },
  api: {
    /** Explicit API origin (e.g. a deployed server). Empty → Metro host IP + devPort. */
    baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
    devPort: 4000,
    timeoutMs: 12_000,
  },
  otp: {
    codeLength: 6,
    resendCooldownSeconds: 42,
    expiryMinutes: 10,
    maxAttempts: 5,
    demoFallbackCode: '482915',
  },
  splash: {
    minDisplayMs: 1650,
  },
  policyVersion: '2026.1',
} as const;
