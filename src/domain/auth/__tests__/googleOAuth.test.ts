/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { mapGoogleSignInError } from '@/services/auth/firebaseErrors';
import {
  buildGoogleAuthUrl,
  bytesToHex,
  encodeParams,
  googleRedirectUri,
  isGoogleClientId,
  parseGoogleRedirect,
  toBase64Url,
} from '../googleOAuth';

const CLIENT_ID = '123-abc.apps.googleusercontent.com';
const REDIRECT = 'com.googleusercontent.apps.123-abc:/oauthredirect';

describe('Google client ID', () => {
  test('accepts only a full client ID', () => {
    expect(isGoogleClientId(CLIENT_ID)).toBe(true);
    expect(isGoogleClientId('')).toBe(false);
    expect(isGoogleClientId('123-abc')).toBe(false);
    expect(isGoogleClientId('com.googleusercontent.apps.123-abc')).toBe(false);
  });

  test('the redirect uses the reversed client ID', () => {
    expect(googleRedirectUri(CLIENT_ID)).toBe(REDIRECT);
  });
});

describe('buildGoogleAuthUrl', () => {
  test('asks for a code with PKCE and the same redirect as the token request', () => {
    const url = new URL(buildGoogleAuthUrl({ clientId: CLIENT_ID, codeChallenge: 'ch', state: 's1' }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT,
      response_type: 'code',
      scope: 'openid email profile',
      code_challenge: 'ch',
      code_challenge_method: 'S256',
      state: 's1',
      prompt: 'select_account',
    });
  });
});

describe('parseGoogleRedirect', () => {
  test('reads and decodes the code', () => {
    expect(parseGoogleRedirect(`${REDIRECT}?state=s1&code=4%2F0Abc&scope=email+profile#`, 's1')).toEqual({
      status: 'code',
      code: '4/0Abc',
    });
  });

  test('rejects a wrong, missing or empty state', () => {
    expect(parseGoogleRedirect(`${REDIRECT}?state=other&code=x`, 's1').status).toBe('invalid');
    expect(parseGoogleRedirect(`${REDIRECT}?code=x`, 's1').status).toBe('invalid');
    expect(parseGoogleRedirect(`${REDIRECT}?state=&code=x`, '').status).toBe('invalid');
  });

  test('a declined request is a cancel; anything else is invalid', () => {
    expect(parseGoogleRedirect(`${REDIRECT}?state=s1&error=access_denied`, 's1').status).toBe('cancelled');
    expect(parseGoogleRedirect(`${REDIRECT}?state=s1&error=server_error`, 's1').status).toBe('invalid');
    expect(parseGoogleRedirect(`${REDIRECT}?state=%E0%A4%A`, 's1').status).toBe('invalid');
    expect(parseGoogleRedirect(REDIRECT, 's1').status).toBe('invalid');
  });
});

describe('encoding', () => {
  test('base64 to base64url, bytes to hex, form values', () => {
    expect(toBase64Url('a+b/c==')).toBe('a-b_c');
    expect(bytesToHex(new Uint8Array([0, 15, 255]))).toBe('000fff');
    expect(encodeParams({ a: 'x y&z', b: '4/0' })).toBe('a=x%20y%26z&b=4%2F0');
  });
});

describe('mapGoogleSignInError', () => {
  test('never blames a password nobody typed', () => {
    expect(mapGoogleSignInError({ code: 'auth/invalid-credential' }).message).not.toContain('password');
    expect(mapGoogleSignInError({ code: 'auth/operation-not-allowed' }).message).toContain('Google');
  });

  test('keeps the shared network message', () => {
    expect(mapGoogleSignInError({ code: 'auth/network-request-failed' }).code).toBe('NETWORK_UNAVAILABLE');
  });
});
