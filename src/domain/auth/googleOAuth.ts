/**
 * Pure pieces of Google's OAuth code flow for an iOS client (no secret; PKCE proves the caller).
 * Spec: https://developers.google.com/identity/protocols/oauth2/native-app
 */
const CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

export function isGoogleClientId(value: string): boolean {
  return /^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(value);
}

/** `123-abc.apps.googleusercontent.com` → `com.googleusercontent.apps.123-abc:/oauthredirect`. */
export function googleRedirectUri(clientId: string): string {
  return `com.googleusercontent.apps.${clientId.slice(0, -CLIENT_ID_SUFFIX.length)}:/oauthredirect`;
}

/** Form / query encoding, written out because React Native's own URL support is partial. */
export function encodeParams(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

export function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildGoogleAuthUrl(params: {
  clientId: string;
  codeChallenge: string;
  state: string;
}): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${encodeParams({
    client_id: params.clientId,
    redirect_uri: googleRedirectUri(params.clientId),
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256',
    state: params.state,
    // Phones get shared on a trek: always ask which account.
    prompt: 'select_account',
  })}`;
}

export type GoogleRedirect =
  | { readonly status: 'code'; readonly code: string }
  | { readonly status: 'cancelled' }
  | { readonly status: 'invalid' };

/** Reads the address Google returned to. A `state` we did not send is never trusted. */
export function parseGoogleRedirect(url: string, expectedState: string): GoogleRedirect {
  const query = url.split('#')[0]?.split('?')[1] ?? '';
  const values = new Map<string, string>();
  try {
    for (const pair of query.split('&')) {
      const at = pair.indexOf('=');
      if (at < 1) continue;
      const value = pair.slice(at + 1).replace(/\+/g, ' ');
      values.set(decodeURIComponent(pair.slice(0, at)), decodeURIComponent(value));
    }
  } catch {
    return { status: 'invalid' };
  }
  if (!expectedState || values.get('state') !== expectedState) return { status: 'invalid' };
  if (values.get('error') === 'access_denied') return { status: 'cancelled' };
  const code = values.get('code');
  return code ? { status: 'code', code } : { status: 'invalid' };
}
