import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Platform, TurboModuleRegistry } from 'react-native';
import { APP_CONFIG } from '@/core/config/env';
import {
  buildGoogleAuthUrl,
  bytesToHex,
  encodeParams,
  GOOGLE_TOKEN_URL,
  googleRedirectUri,
  isGoogleClientId,
  parseGoogleRedirect,
  toBase64Url,
} from '@/domain/auth/googleOAuth';

export type GoogleTokenResult =
  | { readonly status: 'ok'; readonly idToken: string }
  | { readonly status: 'cancelled' }
  /** This platform's client ID is missing from `.env.local`. */
  | { readonly status: 'not_configured' }
  | { readonly status: 'unsupported' }
  /** Android inside Expo Go, which doesn't contain Google's SDK. */
  | { readonly status: 'needs_own_build' }
  /** Google doesn't know this package name + signing fingerprint (SHA-1). */
  | { readonly status: 'app_not_registered' }
  | { readonly status: 'no_play_services' }
  | { readonly status: 'offline' }
  | { readonly status: 'failed'; readonly cause?: unknown };

/** Android status code for a package name / SHA-1 pair that isn't registered with Google. */
const DEVELOPER_ERROR = '10';

/**
 * Android: Google's own account picker. Google refuses the browser redirect used on iPhone for
 * Android apps, so this needs the SDK, and therefore a build of our own instead of Expo Go.
 */
async function requestOnAndroid(): Promise<GoogleTokenResult> {
  // Importing the package without its native half throws, so look for that first.
  if (!TurboModuleRegistry.get('RNGoogleSignin')) return { status: 'needs_own_build' };
  const { webClientId } = APP_CONFIG.google;
  if (!isGoogleClientId(webClientId)) return { status: 'not_configured' };

  try {
    const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = await import(
      '@react-native-google-signin/google-signin'
    );
    try {
      GoogleSignin.configure({ webClientId });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Forget the last choice, so a shared phone always asks which account.
      await GoogleSignin.signOut();
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) return { status: 'cancelled' };
      const { idToken } = response.data;
      return idToken ? { status: 'ok', idToken } : { status: 'failed', cause: 'no id_token' };
    } catch (cause) {
      if (isErrorWithCode(cause)) {
        if (cause.code === DEVELOPER_ERROR) return { status: 'app_not_registered' };
        if (cause.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          return { status: 'no_play_services' };
        }
      }
      return { status: 'failed', cause };
    }
  } catch (cause) {
    return { status: 'failed', cause };
  }
}

/**
 * Google sign-in, returning an ID token for Firebase. Never throws.
 * iPhone: the system browser sheet, which works in Expo Go because iOS hands the redirect back
 * to whoever opened the sheet. Android: see `requestOnAndroid`.
 */
export const safeGoogleSignIn = {
  async requestIdToken(): Promise<GoogleTokenResult> {
    if (Platform.OS === 'android') return requestOnAndroid();
    if (Platform.OS !== 'ios') return { status: 'unsupported' };
    const clientId = APP_CONFIG.google.iosClientId;
    // The web ID looks the same but Google rejects it here with an error page.
    if (!isGoogleClientId(clientId) || clientId === APP_CONFIG.google.webClientId) {
      return { status: 'not_configured' };
    }

    let code: string;
    let verifier: string;
    try {
      // 64 hex characters: inside PKCE's 43–128 limit, with 256 bits of randomness.
      verifier = bytesToHex(await Crypto.getRandomBytesAsync(32));
      const state = bytesToHex(await Crypto.getRandomBytesAsync(16));
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
        { encoding: Crypto.CryptoEncoding.BASE64 }
      );
      const result = await WebBrowser.openAuthSessionAsync(
        buildGoogleAuthUrl({ clientId, codeChallenge: toBase64Url(digest), state }),
        googleRedirectUri(clientId)
      );
      if (result.type !== 'success') return { status: 'cancelled' };
      const redirect = parseGoogleRedirect(result.url, state);
      if (redirect.status === 'cancelled') return { status: 'cancelled' };
      if (redirect.status === 'invalid') return { status: 'failed' };
      code = redirect.code;
    } catch (cause) {
      return { status: 'failed', cause };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), APP_CONFIG.api.timeoutMs);
    try {
      const response = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: encodeParams({
          client_id: clientId,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
          redirect_uri: googleRedirectUri(clientId),
        }),
        signal: controller.signal,
      });
      if (!response.ok) return { status: 'failed', cause: `token endpoint ${response.status}` };
      const body = (await response.json()) as { id_token?: unknown };
      return typeof body.id_token === 'string'
        ? { status: 'ok', idToken: body.id_token }
        : { status: 'failed', cause: 'no id_token' };
    } catch {
      return { status: 'offline' };
    } finally {
      clearTimeout(timer);
    }
  },
};
