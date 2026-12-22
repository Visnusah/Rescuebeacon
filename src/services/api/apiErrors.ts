import { createAppError, type AppError } from '@/core/errors/AppError';

interface ApiErrorBody {
  readonly error?: { readonly code?: unknown; readonly message?: unknown; readonly field?: unknown };
}

/** Pure: maps an API error response (`{ error: { code, message, field } }`) to an AppError. */
export function mapApiError(status: number, body: unknown): AppError {
  const payload = (body && typeof body === 'object' ? (body as ApiErrorBody).error : undefined) ?? {};
  const code = typeof payload.code === 'string' ? payload.code : '';
  const message = typeof payload.message === 'string' && payload.message ? payload.message : null;
  const field = typeof payload.field === 'string' ? payload.field : undefined;

  if (status === 401) {
    return createAppError('AUTH_SESSION_EXPIRED', 'Your sign-in expired. Log in again.');
  }
  if (code === 'PROFILE_NOT_FOUND') {
    return createAppError(
      'AUTH_PROFILE_MISSING',
      message ?? 'No RescueBeacon profile for this account yet.'
    );
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return createAppError('VALIDATION_ERROR', message ?? 'Some details were not accepted.', {
      field,
    });
  }
  if (status === 503) {
    return createAppError(
      'SERVER_ERROR',
      message ?? 'The RescueBeacon server is not ready. Try again shortly.'
    );
  }
  return createAppError(
    'SERVER_ERROR',
    message ?? `The RescueBeacon server answered with an error (${status}).`
  );
}

export function networkError(cause?: unknown): AppError {
  return createAppError(
    'NETWORK_UNAVAILABLE',
    'Can’t reach the RescueBeacon server. Check your connection and try again.',
    { cause }
  );
}
