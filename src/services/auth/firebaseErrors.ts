import { createAppError, type AppError } from '@/core/errors/AppError';

function errorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code: unknown }).code);
  }
  return '';
}

/** Pure: Firebase Auth error (`auth/...` codes) → user-facing AppError. */
export function mapFirebaseAuthError(error: unknown): AppError {
  switch (errorCode(error)) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return createAppError('AUTH_INVALID_CREDENTIALS', 'Email or password is incorrect.');
    case 'auth/user-disabled':
      return createAppError('AUTH_INVALID_CREDENTIALS', 'This account has been disabled.');
    case 'auth/email-already-in-use':
      return createAppError(
        'AUTH_ACCOUNT_EXISTS',
        'An account with this email already exists. Try logging in instead.',
        { field: 'email' }
      );
    case 'auth/invalid-email':
      return createAppError('VALIDATION_ERROR', 'Enter a valid email address.', { field: 'email' });
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return createAppError('VALIDATION_ERROR', 'Choose a stronger password (8+ characters).', {
        field: 'password',
      });
    case 'auth/too-many-requests':
      return createAppError(
        'AUTH_RATE_LIMITED',
        'Too many attempts. Wait a few minutes, then try again.'
      );
    case 'auth/network-request-failed':
      return createAppError(
        'NETWORK_UNAVAILABLE',
        'No connection. Sign-in needs signal the first time on this phone.'
      );
    case 'auth/requires-recent-login':
    case 'auth/user-token-expired':
      return createAppError('AUTH_SESSION_EXPIRED', 'Your sign-in expired. Log in again.');
    case 'auth/operation-not-allowed':
      return createAppError(
        'UNEXPECTED_ERROR',
        'Email sign-in is switched off for this Firebase project (Authentication → Sign-in method).'
      );
    default:
      return createAppError('UNEXPECTED_ERROR', 'Sign-in failed. Please try again.', {
        cause: error,
      });
  }
}

/** Same codes while moving an account to a new address, where only the password can be wrong. */
export function mapEmailChangeError(error: unknown): AppError {
  switch (errorCode(error)) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
      return createAppError('AUTH_INVALID_CREDENTIALS', 'That password is incorrect.', {
        field: 'password',
      });
    case 'auth/email-already-in-use':
      return createAppError('AUTH_ACCOUNT_EXISTS', 'Another account already uses this email.', {
        field: 'newEmail',
      });
    case 'auth/network-request-failed':
      return createAppError(
        'NETWORK_UNAVAILABLE',
        'No connection. Changing your email needs signal.'
      );
    case 'auth/operation-not-allowed':
      return createAppError(
        'UNEXPECTED_ERROR',
        'Firebase refused this email change. Check Authentication → Settings → User actions.',
        { cause: error }
      );
    case 'auth/invalid-email':
    case 'auth/user-disabled':
    case 'auth/too-many-requests':
    case 'auth/requires-recent-login':
    case 'auth/user-token-expired':
      return mapFirebaseAuthError(error);
    default:
      return createAppError('UNEXPECTED_ERROR', 'Your email couldn’t be changed. Try again.', {
        cause: error,
      });
  }
}

/** True when Firebase ended the sign-in, which it does once a new address is verified. */
export function isSignInEnded(error: unknown): boolean {
  return ['auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-not-found'].includes(
    errorCode(error)
  );
}

/** The same codes mean different things after a Google sign-in, where no password was typed. */
export function mapGoogleSignInError(error: unknown): AppError {
  switch (errorCode(error)) {
    case 'auth/operation-not-allowed':
      return createAppError(
        'UNEXPECTED_ERROR',
        'Google sign-in is switched off for this Firebase project (Authentication → Sign-in method).'
      );
    case 'auth/invalid-credential':
      return createAppError(
        'UNEXPECTED_ERROR',
        'Firebase didn’t accept this Google sign-in. Check that the iOS client ID belongs to the same Firebase project.',
        { cause: error }
      );
    case 'auth/account-exists-with-different-credential':
      return createAppError(
        'AUTH_ACCOUNT_EXISTS',
        'This email already has a password. Log in with your email and password instead.'
      );
    default:
      return mapFirebaseAuthError(error);
  }
}
