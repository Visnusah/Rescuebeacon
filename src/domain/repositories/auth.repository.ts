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
import type { SafetyProfileEditInput } from '@/domain/validators/profile.validators';

export interface SignInResponse {
  readonly user: User;
  readonly session: AuthSession;
}

export type GoogleSignInOutcome =
  | ({ readonly status: 'signed_in' } & SignInResponse)
  /** First time here: the safety profile and consent are still needed. */
  | { readonly status: 'needs_profile'; readonly fullName: string; readonly email: string }
  | { readonly status: 'cancelled' };

/**
 * Abstract authentication repository contract.
 * Implemented today by DemoAuthService; tomorrow by FirebaseAuthService + Express API
 * without modifying Zustand stores or UI components.
 */
export interface IAuthRepository {
  hydrateSession(): Promise<Result<AuthStateSnapshot, AppError>>;
  markOnboardingComplete(): Promise<Result<void, AppError>>;
  resetOnboardingForDemo(): Promise<Result<void, AppError>>;

  signIn(input: LoginInput): Promise<Result<SignInResponse, AppError>>;
  signInWithBiometrics(): Promise<Result<SignInResponse, AppError>>;
  /** After `needs_profile`, finish with `completeRegistration` or abandon with `signOut`. */
  signInWithGoogle(): Promise<Result<GoogleSignInOutcome, AppError>>;
  signOut(): Promise<Result<void, AppError>>;

  /** Phase 6: Profile → Safety profile → Edit. Returns the updated user. */
  updateSafetyProfile(
    userId: string,
    input: SafetyProfileEditInput
  ): Promise<Result<User, AppError>>;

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
