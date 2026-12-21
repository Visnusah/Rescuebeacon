import type { AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import type {
  AuthSession,
  AuthStateSnapshot,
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
  signOut(): Promise<Result<void, AppError>>;

  /** Phase 6: Profile → Safety profile → Edit. Returns the updated user. */
  updateSafetyProfile(
    userId: string,
    input: SafetyProfileEditInput
  ): Promise<Result<User, AppError>>;

  requestOtp(params: {
    email: string;
    purpose: OtpPurpose;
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
