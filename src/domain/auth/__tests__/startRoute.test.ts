/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { resolveStartRoute } from '../startRoute';

describe('resolveStartRoute', () => {
  it('shows onboarding until an account has been used on this phone', () => {
    expect(resolveStartRoute({ signedIn: false, hasUsedAccount: false })).toBe('onboarding');
  });

  it('sends someone who signed out to login', () => {
    expect(resolveStartRoute({ signedIn: false, hasUsedAccount: true })).toBe('login');
  });

  it('opens the app when signed in', () => {
    expect(resolveStartRoute({ signedIn: true, hasUsedAccount: true })).toBe('home');
    expect(resolveStartRoute({ signedIn: true, hasUsedAccount: false })).toBe('home');
  });
});
