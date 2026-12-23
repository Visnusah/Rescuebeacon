/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { isSignInEnded, mapEmailChangeError } from '../firebaseErrors';

describe('email change errors', () => {
  it('blames the password, not the email, for a wrong password', () => {
    for (const code of ['auth/invalid-credential', 'auth/wrong-password']) {
      expect(mapEmailChangeError({ code }).message).toBe('That password is incorrect.');
    }
  });

  it('explains taken addresses, no signal and too many tries', () => {
    expect(mapEmailChangeError({ code: 'auth/email-already-in-use' }).code).toBe(
      'AUTH_ACCOUNT_EXISTS'
    );
    expect(mapEmailChangeError({ code: 'auth/network-request-failed' }).code).toBe(
      'NETWORK_UNAVAILABLE'
    );
    expect(mapEmailChangeError({ code: 'auth/too-many-requests' }).code).toBe('AUTH_RATE_LIMITED');
    expect(mapEmailChangeError(new Error('boom')).message).toContain('couldn’t be changed');
  });

  it('knows when Firebase ended the sign-in', () => {
    expect(isSignInEnded({ code: 'auth/user-token-expired' })).toBe(true);
    expect(isSignInEnded({ code: 'auth/network-request-failed' })).toBe(false);
    expect(isSignInEnded(null)).toBe(false);
  });
});
