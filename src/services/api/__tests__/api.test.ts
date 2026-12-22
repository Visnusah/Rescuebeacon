/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { mapFirebaseAuthError } from '@/services/auth/firebaseErrors';
import { mapApiError, networkError } from '../apiErrors';
import { resolveApiBaseUrl } from '../apiUrl';

describe('resolveApiBaseUrl', () => {
  test('explicit URL wins and loses its trailing slash', () => {
    expect(
      resolveApiBaseUrl({
        explicit: 'https://api.example.org/ ',
        hostUri: '10.0.0.2:8081',
        port: 4000,
      })
    ).toBe('https://api.example.org');
  });

  test('dev: reuses the Metro host IP with the API port', () => {
    expect(resolveApiBaseUrl({ explicit: '', hostUri: '192.168.1.68:8081', port: 4000 })).toBe(
      'http://192.168.1.68:4000'
    );
  });

  test('tunnel host or no host → null', () => {
    expect(
      resolveApiBaseUrl({ explicit: '', hostUri: 'abc-anon-8081.exp.direct', port: 4000 })
    ).toBeNull();
    expect(resolveApiBaseUrl({ explicit: '', hostUri: null, port: 4000 })).toBeNull();
  });
});

describe('mapApiError', () => {
  test('401 → session expired', () => {
    expect(mapApiError(401, null).code).toBe('AUTH_SESSION_EXPIRED');
  });

  test('missing profile keeps the server message', () => {
    const e = mapApiError(404, { error: { code: 'PROFILE_NOT_FOUND', message: 'No profile.' } });
    expect(e.code).toBe('AUTH_PROFILE_MISSING');
    expect(e.message).toBe('No profile.');
  });

  test('validation keeps the field', () => {
    const e = mapApiError(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'bloodType is not a known option',
        field: 'bloodType',
      },
    });
    expect(e.code).toBe('VALIDATION_ERROR');
    expect(e.field).toBe('bloodType');
  });

  test('anything else is a server error, even with a junk body', () => {
    expect(mapApiError(500, 'oops').code).toBe('SERVER_ERROR');
    expect(mapApiError(503, {}).code).toBe('SERVER_ERROR');
  });

  test('networkError is retryable offline', () => {
    expect(networkError(new Error('aborted')).code).toBe('NETWORK_UNAVAILABLE');
  });
});

describe('mapFirebaseAuthError', () => {
  test('wrong password and unknown user read the same (no account probing)', () => {
    expect(mapFirebaseAuthError({ code: 'auth/invalid-credential' }).message).toBe(
      mapFirebaseAuthError({ code: 'auth/user-not-found' }).message
    );
  });

  test('maps the codes the screens care about', () => {
    expect(mapFirebaseAuthError({ code: 'auth/email-already-in-use' }).code).toBe(
      'AUTH_ACCOUNT_EXISTS'
    );
    expect(mapFirebaseAuthError({ code: 'auth/too-many-requests' }).code).toBe(
      'AUTH_RATE_LIMITED'
    );
    expect(mapFirebaseAuthError({ code: 'auth/network-request-failed' }).code).toBe(
      'NETWORK_UNAVAILABLE'
    );
    expect(mapFirebaseAuthError({ code: 'auth/weak-password' }).field).toBe('password');
  });

  test('unknown errors fall back safely', () => {
    expect(mapFirebaseAuthError(new Error('boom')).code).toBe('UNEXPECTED_ERROR');
    expect(mapFirebaseAuthError(null).code).toBe('UNEXPECTED_ERROR');
  });
});
