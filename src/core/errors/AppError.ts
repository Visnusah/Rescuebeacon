export type AppErrorCode =
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_ACCOUNT_EXISTS'
  | 'AUTH_ACCOUNT_NOT_FOUND'
  | 'AUTH_OTP_INVALID'
  | 'AUTH_OTP_EXPIRED'
  | 'AUTH_OTP_LOCKED'
  | 'AUTH_BIOMETRICS_UNAVAILABLE'
  | 'AUTH_BIOMETRICS_CANCELLED'
  | 'AUTH_EMAIL_NOT_VERIFIED'
  | 'AUTH_PROFILE_MISSING'
  | 'AUTH_SESSION_EXPIRED'
  | 'AUTH_RATE_LIMITED'
  | 'TREK_QR_INVALID'
  | 'TREK_STATION_NOT_FOUND'
  | 'TREK_ROUTE_NOT_FOUND'
  | 'TREK_PLAN_INVALID'
  | 'TREK_ALREADY_ACTIVE'
  | 'TREK_NOT_ACTIVE'
  | 'TREK_CHECKIN_INVALID'
  | 'TREK_GROUP_INVALID'
  | 'CAMERA_UNAVAILABLE'
  | 'VALIDATION_ERROR'
  | 'STORAGE_ERROR'
  | 'NETWORK_UNAVAILABLE'
  | 'SERVER_ERROR'
  | 'UNEXPECTED_ERROR';

export interface AppError {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly field?: string;
  readonly cause?: unknown;
}

export function createAppError(
  code: AppErrorCode,
  message: string,
  options?: { field?: string; cause?: unknown }
): AppError {
  return {
    code,
    message,
    field: options?.field,
    cause: options?.cause,
  };
}
