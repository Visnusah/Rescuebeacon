export type StartRoute = 'home' | 'login' | 'onboarding';

/**
 * Where the app goes after the splash. Onboarding shows on every launch until an account has been
 * used on this phone; skipping the slides doesn't count.
 */
export function resolveStartRoute(state: {
  readonly signedIn: boolean;
  readonly hasUsedAccount: boolean;
}): StartRoute {
  if (state.signedIn) return 'home';
  return state.hasUsedAccount ? 'login' : 'onboarding';
}
