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
