import type { AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import type {
  AuthSession,
  AuthStateSnapshot,
  AvatarPhoto,
  LoginInput,
  OtpChallenge,
  OtpPurpose,
  RegistrationDraft,
  User,
} from '@/domain/entities';
import type { EmailChangeInput, SafetyProfileEdit } from '@/domain/validators/profile.validators';

export interface SignInResponse {
  readonly user: User;
  readonly session: AuthSession;
}

export type GoogleSignInOutcome =
  | ({ readonly status: 'signed_in' } & SignInResponse)
  /** First time here: the safety profile and consent are still needed. */
  | { readonly status: 'needs_profile'; readonly fullName: string; readonly email: string }
  | { readonly status: 'cancelled' };

/** A verification link is on its way to `newEmail`; the account keeps its old address until then. */
export interface PendingEmailChange {
  readonly newEmail: string;
  /** Demo mode: nothing was really sent. */
  readonly simulated: boolean;
}

/**
 * Abstract authentication repository contract.
 * Implemented today by DemoAuthService; tomorrow by FirebaseAuthService + Express API
 * without modifying Zustand stores or UI components.
 */
export interface IAuthRepository {
  hydrateSession(): Promise<Result<AuthStateSnapshot, AppError>>;
  /** Demo tool: makes this phone look new, so onboarding shows again. */
  forgetAccountUsed(): Promise<Result<void, AppError>>;

  signIn(input: LoginInput): Promise<Result<SignInResponse, AppError>>;
  signInWithBiometrics(): Promise<Result<SignInResponse, AppError>>;
  /** After `needs_profile`, finish with `completeRegistration` or abandon with `signOut`. */
  signInWithGoogle(): Promise<Result<GoogleSignInOutcome, AppError>>;
  signOut(): Promise<Result<void, AppError>>;

  /** Profile → Your details / Emergency contact → Edit. Returns the updated user. */
  updateSafetyProfile(userId: string, edit: SafetyProfileEdit): Promise<Result<User, AppError>>;

  /** False for Google-only accounts: they have no password and their address comes from Google. */
  canChangeEmail(userId: string): Promise<boolean>;
  /** Checks the password, then emails a verification link to the new address. */
  requestEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<PendingEmailChange, AppError>>;
  /**
   * Call once the link was opened. Opening it can end the current sign-in, so this logs back in
   * with the new address, which needs the password.
   */
  confirmEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<SignInResponse, AppError>>;

  /** Profile → photo. `null` removes it. Returns the updated user. */
  updateAvatar(userId: string, photo: AvatarPhoto | null): Promise<Result<User, AppError>>;

  /**
   * Starts email verification or a password reset. Firebase mode creates the account here
   * (so `password` is required for 'email_verification') and sends a link instead of a code;
   * the returned challenge's `delivery` tells the screen which UI to show.
   */
  requestOtp(params: {
    email: string;
    purpose: OtpPurpose;
    password?: string;
  }): Promise<Result<OtpChallenge, AppError>>;

  verifyOtp(params: {
    challengeId: string;
    email: string;
    purpose: OtpPurpose;
    code: string;
  }): Promise<Result<void, AppError>>;

  completeRegistration(draft: RegistrationDraft): Promise<Result<SignInResponse, AppError>>;

  resetPassword(params: {
    email: string;
    challengeId: string;
    newPassword: string;
  }): Promise<Result<void, AppError>>;
}
