import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { APP_CONFIG } from '@/core/config/env';

// Metro loads @firebase/auth's React Native build (via the `react-native` export condition), which
// exports getReactNativePersistence; the package's TypeScript entry is the web one, which omits it.
const { getReactNativePersistence } = FirebaseAuth as typeof FirebaseAuth & {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

let cachedAuth: Auth | null = null;

/**
 * Lazily creates the Firebase app + Auth. Persistence uses AsyncStorage so the sign-in survives
 * app restarts (and offline launches). Nothing runs until auth is first needed, so demo mode
 * never touches Firebase. Analytics is left out: it is web-only and fails in React Native.
 */
export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  const app = getApps().length > 0 ? getApp() : initializeApp(APP_CONFIG.firebase);
  try {
    cachedAuth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Fast Refresh re-runs modules while Auth already exists on the app instance.
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

/** Current user's Firebase ID token (refreshed by the SDK when stale), or null if signed out/offline. */
export async function getCurrentIdToken(): Promise<string | null> {
  try {
    const user = getFirebaseAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}
