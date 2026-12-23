import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User as FirebaseUser,
} from 'firebase/auth';
import { Platform } from 'react-native';
import { APP_CONFIG } from '@/core/config/env';
import { createAppError, type AppError } from '@/core/errors/AppError';
import { safeBiometrics } from '@/core/platform/biometrics';
import { getFirebaseAuth } from '@/core/platform/firebase';
import { safeGoogleSignIn } from '@/core/platform/googleSignIn';
import { safeStorage } from '@/core/platform/storage';
import { err, ok, type Result } from '@/core/result/Result';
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
import type {
  GoogleSignInOutcome,
  IAuthRepository,
  PendingEmailChange,
  SignInResponse,
} from '@/domain/repositories/auth.repository';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  validateEmail,
  validateFullName,
} from '@/domain/validators/auth.validators';
import {
  applySafetyProfileEdit,
  safetyProfileEditError,
  validateEmailChange,
  type EmailChangeInput,
  type SafetyProfileEdit,
} from '@/domain/validators/profile.validators';
import { apiRequest } from '@/services/api/apiClient';
import { saveAvatar } from '@/services/api/avatarUpload';
import {
  isSignInEnded,
  mapEmailChangeError,
  mapFirebaseAuthError,
  mapGoogleSignInError,
} from './firebaseErrors';

const STORAGE_KEYS = {
  /** Last profile fetched from the API — lets a signed-in hiker open the app with no signal. */
  cachedUser: 'rb.fb.user.v1',
  /** Set by a finished sign-in or sign-up, and kept after signing out. */
  accountUsed: 'rb.account.used.v1',
} as const;

const LINK_VALID_HOURS = 24;

interface UserResponse {
  readonly user: User;
}

async function buildSession(fbUser: FirebaseUser, userId: string): Promise<AuthSession> {
  try {
    const token = await fbUser.getIdTokenResult();
    return {
      sessionId: `fb_${fbUser.uid}`,
      userId,
      mode: 'firebase',
      accessToken: token.token,
      issuedAt: new Date(token.issuedAtTime).toISOString(),
      expiresAt: new Date(token.expirationTime).toISOString(),
    };
  } catch {
    // Offline with an expired token: the SDK refreshes it once signal returns.
    const now = new Date().toISOString();
    return {
      sessionId: `fb_${fbUser.uid}`,
      userId,
      mode: 'firebase',
      accessToken: '',
      issuedAt: now,
      expiresAt: now,
    };
  }
}

function linkChallenge(email: string, purpose: OtpPurpose, uid: string): OtpChallenge {
  const now = Date.now();
  return {
    challengeId: `fb_${purpose}_${uid}_${now.toString(36)}`,
    email,
    purpose,
    delivery: 'link',
    codeLength: 6,
    expiresAt: new Date(now + LINK_VALID_HOURS * 3_600_000).toISOString(),
    resendAvailableAt: new Date(now + APP_CONFIG.otp.resendCooldownSeconds * 1000).toISOString(),
    attemptsRemaining: APP_CONFIG.otp.maxAttempts,
  };
}

/**
 * Real accounts: Firebase Auth for identity, the RescueBeacon API (MongoDB) for the profile.
 * Email verification and password reset use Firebase's email links, so no email service or
 * service-account key is needed yet.
 */
class FirebaseAuthService implements IAuthRepository {
  private async fetchProfile(
    fbUser: FirebaseUser,
    forceRefresh = false
  ): Promise<Result<User, AppError>> {
    let idToken: string;
    try {
      idToken = await fbUser.getIdToken(forceRefresh);
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }
    const res = await apiRequest<UserResponse>('/v1/me', { idToken });
    return res.ok ? ok(res.value.user) : res;
  }

  private async signedIn(fbUser: FirebaseUser, user: User): Promise<SignInResponse> {
    await Promise.all([
      safeStorage.setJson(STORAGE_KEYS.cachedUser, user),
      safeStorage.setString(STORAGE_KEYS.accountUsed, 'true'),
    ]);
    return { user, session: await buildSession(fbUser, user.id) };
  }

  async hydrateSession(): Promise<Result<AuthStateSnapshot, AppError>> {
    const hasUsedAccount =
      (await safeStorage.getString(STORAGE_KEYS.accountUsed)) === 'true';
    const signedOut = ok({ user: null, session: null, hasUsedAccount });

    try {
      const auth = getFirebaseAuth();
      await auth.authStateReady();
      const fbUser = auth.currentUser;
      if (!fbUser) return signedOut;

      const remote = await this.fetchProfile(fbUser);
      if (remote.ok) {
        const { user, session } = await this.signedIn(fbUser, remote.value);
        return ok({ user, session, hasUsedAccount: true });
      }

      if (
        remote.error.code === 'AUTH_PROFILE_MISSING' ||
        remote.error.code === 'AUTH_SESSION_EXPIRED'
      ) {
        // Half-finished sign-up or revoked sign-in: start clean at the login screen.
        await this.signOut();
        return signedOut;
      }

      // No signal / server down: trust the profile cached on this phone for the same account.
      const cached = await safeStorage.getJson<User>(STORAGE_KEYS.cachedUser);
      if (cached && cached.firebaseUid === fbUser.uid) {
        await safeStorage.setString(STORAGE_KEYS.accountUsed, 'true');
        return ok({
          user: cached,
          session: await buildSession(fbUser, cached.id),
          hasUsedAccount: true,
        });
      }
      return signedOut;
    } catch (cause) {
      return err(createAppError('UNEXPECTED_ERROR', 'Could not restore your sign-in.', { cause }));
    }
  }

  async forgetAccountUsed(): Promise<Result<void, AppError>> {
    await safeStorage.remove(STORAGE_KEYS.accountUsed);
    return ok(undefined);
  }

  async signIn(input: LoginInput): Promise<Result<SignInResponse, AppError>> {
    const emailError = validateEmail(input.email);
    if (emailError) return err(createAppError('VALIDATION_ERROR', emailError, { field: 'email' }));
    if (!input.password) {
      return err(
        createAppError('VALIDATION_ERROR', 'Please enter your password.', { field: 'password' })
      );
    }

    let fbUser: FirebaseUser;
    try {
      const cred = await signInWithEmailAndPassword(
        getFirebaseAuth(),
        normalizeEmail(input.email),
        input.password
      );
      fbUser = cred.user;
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }

    const profile = await this.fetchProfile(fbUser);
    if (!profile.ok) {
      await this.signOut();
      if (profile.error.code === 'AUTH_PROFILE_MISSING') {
        return err(
          createAppError(
            'AUTH_PROFILE_MISSING',
            'You haven’t finished creating your account. Tap Create account and use the same email and password to finish.'
          )
        );
      }
      return profile;
    }
    return ok(await this.signedIn(fbUser, profile.value));
  }

  async signInWithBiometrics(): Promise<Result<SignInResponse, AppError>> {
    const { label } = await safeBiometrics.getAvailability();
    return err(
      createAppError(
        'AUTH_BIOMETRICS_UNAVAILABLE',
        `${label} sign-in isn’t available for online accounts yet. Log in with your email and password — you’ll stay signed in on this phone.`
      )
    );
  }

  async signInWithGoogle(): Promise<Result<GoogleSignInOutcome, AppError>> {
    const google = await safeGoogleSignIn.requestIdToken();
    switch (google.status) {
      case 'ok':
        break;
      case 'cancelled':
        return ok({ status: 'cancelled' });
      case 'not_configured':
        return err(
          createAppError(
            'UNEXPECTED_ERROR',
            Platform.OS === 'ios'
              ? 'Google sign-in on iPhone needs an iOS client ID from Firebase (a web client ID won’t work). Set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID in apps/mobile/.env.local, then restart.'
              : 'Google sign-in on Android needs the web client ID. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in apps/mobile/.env.local, then restart.'
          )
        );
      case 'needs_own_build':
        return err(
          createAppError(
            'UNEXPECTED_ERROR',
            'Google sign-in on Android doesn’t work in Expo Go. Open the RescueBeacon development app, or log in with your email.'
          )
        );
      case 'app_not_registered':
        return err(
          createAppError(
            'UNEXPECTED_ERROR',
            'Google doesn’t recognise this Android app. Add its package name and SHA-1 fingerprint in Firebase.'
          )
        );
      case 'no_play_services':
        return err(
          createAppError(
            'UNEXPECTED_ERROR',
            'Google sign-in needs Google Play services on this phone. Log in with your email instead.'
          )
        );
      case 'unsupported':
        return err(
          createAppError('UNEXPECTED_ERROR', 'Google sign-in works in the phone app only.')
        );
      case 'offline':
        return err(
          createAppError('NETWORK_UNAVAILABLE', 'No connection. Google sign-in needs signal.')
        );
      case 'failed':
        return err(
          createAppError('UNEXPECTED_ERROR', 'Google sign-in didn’t finish. Please try again.', {
            cause: google.cause,
          })
        );
    }

    let fbUser: FirebaseUser;
    try {
      const credential = GoogleAuthProvider.credential(google.idToken);
      fbUser = (await signInWithCredential(getFirebaseAuth(), credential)).user;
    } catch (error) {
      return err(mapGoogleSignInError(error));
    }

    const profile = await this.fetchProfile(fbUser);
    if (profile.ok) {
      return ok({ status: 'signed_in', ...(await this.signedIn(fbUser, profile.value)) });
    }
    if (profile.error.code === 'AUTH_PROFILE_MISSING') {
      // Stays signed in to Firebase so completeRegistration can create the profile.
      return ok({
        status: 'needs_profile',
        fullName: fbUser.displayName ?? '',
        email: fbUser.email ?? '',
      });
    }
    await this.signOut();
    return profile;
  }

  async signOut(): Promise<Result<void, AppError>> {
    try {
      await firebaseSignOut(getFirebaseAuth());
    } catch {
      // Signing out locally must never fail the UI.
    }
    await safeStorage.remove(STORAGE_KEYS.cachedUser);
    return ok(undefined);
  }

  async updateSafetyProfile(
    userId: string,
    edit: SafetyProfileEdit
  ): Promise<Result<User, AppError>> {
    const fbUser = getFirebaseAuth().currentUser;
    const cached = await safeStorage.getJson<User>(STORAGE_KEYS.cachedUser);
    if (!fbUser || !cached || cached.id !== userId) {
      return err(createAppError('AUTH_SESSION_EXPIRED', 'Sign in again to edit your profile.'));
    }
    const invalid = safetyProfileEditError(cached.safetyProfile, edit);
    if (invalid) return err(createAppError('VALIDATION_ERROR', invalid));

    let idToken: string;
    try {
      idToken = await fbUser.getIdToken();
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }
    const res = await apiRequest<UserResponse>('/v1/me/safety-profile', {
      method: 'PATCH',
      idToken,
      body: { safetyProfile: applySafetyProfileEdit(cached.safetyProfile, edit) },
    });
    if (!res.ok) {
      return res.error.code === 'NETWORK_UNAVAILABLE'
        ? err(
            createAppError(
              'NETWORK_UNAVAILABLE',
              'No connection — profile changes need signal to save.'
            )
          )
        : res;
    }
    await safeStorage.setJson(STORAGE_KEYS.cachedUser, res.value.user);
    return ok(res.value.user);
  }

  async canChangeEmail(): Promise<boolean> {
    const providers = getFirebaseAuth().currentUser?.providerData ?? [];
    return providers.some((p) => p.providerId === EmailAuthProvider.PROVIDER_ID);
  }

  async requestEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<PendingEmailChange, AppError>> {
    const fbUser = getFirebaseAuth().currentUser;
    const cached = await safeStorage.getJson<User>(STORAGE_KEYS.cachedUser);
    if (!fbUser?.email || !cached || cached.id !== userId) {
      return err(createAppError('AUTH_SESSION_EXPIRED', 'Sign in again to change your email.'));
    }
    const errors = validateEmailChange(input, fbUser.email);
    const invalid = errors ? Object.values(errors)[0] : null;
    if (invalid) return err(createAppError('VALIDATION_ERROR', invalid));

    const newEmail = normalizeEmail(input.newEmail);
    try {
      await reauthenticateWithCredential(
        fbUser,
        EmailAuthProvider.credential(fbUser.email, input.password)
      );
      await verifyBeforeUpdateEmail(fbUser, newEmail);
    } catch (error) {
      return err(mapEmailChangeError(error));
    }
    return ok({ newEmail, simulated: false });
  }

  async confirmEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<SignInResponse, AppError>> {
    const auth = getFirebaseAuth();
    const newEmail = normalizeEmail(input.newEmail);
    let fbUser = auth.currentUser;

    if (fbUser) {
      try {
        await reload(fbUser);
        if (fbUser.email?.toLowerCase() !== newEmail) {
          return err(
            createAppError(
              'AUTH_EMAIL_NOT_VERIFIED',
              `Not verified yet. Open the link we sent to ${newEmail} (check spam), then tap again.`
            )
          );
        }
      } catch (error) {
        if (!isSignInEnded(error)) return err(mapEmailChangeError(error));
        fbUser = null;
      }
    }

    if (!fbUser) {
      if (!input.password) {
        return err(
          createAppError('AUTH_SESSION_EXPIRED', 'Enter your password to finish.', {
            field: 'password',
          })
        );
      }
      try {
        fbUser = (await signInWithEmailAndPassword(auth, newEmail, input.password)).user;
      } catch (error) {
        return err(mapEmailChangeError(error));
      }
    }

    // A fresh token carries the new address, which the server then copies to the profile.
    const profile = await this.fetchProfile(fbUser, true);
    if (!profile.ok) return profile;
    if (profile.value.id !== userId) {
      await this.signOut();
      return err(
        createAppError('AUTH_SESSION_EXPIRED', 'That email belongs to another account. Log in again.')
      );
    }
    return ok(await this.signedIn(fbUser, profile.value));
  }

  async updateAvatar(userId: string, photo: AvatarPhoto | null): Promise<Result<User, AppError>> {
    const fbUser = getFirebaseAuth().currentUser;
    const cached = await safeStorage.getJson<User>(STORAGE_KEYS.cachedUser);
    if (!fbUser || !cached || cached.id !== userId) {
      return err(createAppError('AUTH_SESSION_EXPIRED', 'Sign in again to change your photo.'));
    }
    let idToken: string;
    try {
      idToken = await fbUser.getIdToken();
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }

    const saved = await saveAvatar(idToken, photo);
    if (!saved.ok) return saved;
    await safeStorage.setJson(STORAGE_KEYS.cachedUser, saved.value);
    return saved;
  }

  async requestOtp(params: {
    email: string;
    purpose: OtpPurpose;
    password?: string;
  }): Promise<Result<OtpChallenge, AppError>> {
    const emailError = validateEmail(params.email);
    if (emailError) return err(createAppError('VALIDATION_ERROR', emailError, { field: 'email' }));
    const email = normalizeEmail(params.email);
    const auth = getFirebaseAuth();

    if (params.purpose === 'password_reset') {
      try {
        await sendPasswordResetEmail(auth, email);
        return ok(linkChallenge(email, 'password_reset', 'reset'));
      } catch (error) {
        return err(mapFirebaseAuthError(error));
      }
    }

    // Resend for the account this sign-up already created.
    const current = auth.currentUser;
    if (current && current.email?.toLowerCase() === email) {
      try {
        if (!current.emailVerified) await sendEmailVerification(current);
        return ok(linkChallenge(email, 'email_verification', current.uid));
      } catch (error) {
        return err(mapFirebaseAuthError(error));
      }
    }

    if (!params.password) {
      return err(
        createAppError('VALIDATION_ERROR', 'Enter a password first.', { field: 'password' })
      );
    }

    let fbUser: FirebaseUser;
    try {
      fbUser = (await createUserWithEmailAndPassword(auth, email, params.password)).user;
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      if (mapped.code !== 'AUTH_ACCOUNT_EXISTS') return err(mapped);
      // Same email + password as an unfinished sign-up → let them resume it.
      const resumed = await this.resumeUnfinishedSignUp(email, params.password);
      if (!resumed) return err(mapped);
      fbUser = resumed;
    }

    try {
      if (!fbUser.emailVerified) await sendEmailVerification(fbUser);
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }
    return ok(linkChallenge(email, 'email_verification', fbUser.uid));
  }

  /** Signs in to an existing Firebase account that has no RescueBeacon profile yet. */
  private async resumeUnfinishedSignUp(
    email: string,
    password: string
  ): Promise<FirebaseUser | null> {
    try {
      const fbUser = (await signInWithEmailAndPassword(getFirebaseAuth(), email, password)).user;
      const profile = await this.fetchProfile(fbUser);
      if (!profile.ok && profile.error.code === 'AUTH_PROFILE_MISSING') return fbUser;
      await this.signOut();
      return null;
    } catch {
      return null;
    }
  }

  async verifyOtp(params: {
    challengeId: string;
    email: string;
    purpose: OtpPurpose;
    code: string;
  }): Promise<Result<void, AppError>> {
    if (params.purpose === 'password_reset') return ok(undefined);

    const fbUser = getFirebaseAuth().currentUser;
    if (!fbUser) {
      return err(
        createAppError(
          'AUTH_SESSION_EXPIRED',
          'Your sign-up session ended. Go back and start again.'
        )
      );
    }
    try {
      await reload(fbUser);
      if (!fbUser.emailVerified) {
        return err(
          createAppError(
            'AUTH_EMAIL_NOT_VERIFIED',
            'Not verified yet. Open the link in the email we sent (check spam), then tap again.'
          )
        );
      }
      // Refresh the ID token so the server sees email_verified = true.
      await fbUser.getIdToken(true);
      return ok(undefined);
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }
  }

  async completeRegistration(draft: RegistrationDraft): Promise<Result<SignInResponse, AppError>> {
    const nameError = validateFullName(draft.account.fullName);
    if (nameError) {
      return err(createAppError('VALIDATION_ERROR', nameError, { field: 'fullName' }));
    }
    const withGoogle = draft.provider === 'google';
    if (!withGoogle && !evaluatePasswordStrength(draft.account.password).isAcceptable) {
      return err(createAppError('VALIDATION_ERROR', 'Password must be at least 8 characters.'));
    }
    if (!withGoogle && !draft.emailVerified) {
      return err(createAppError('AUTH_EMAIL_NOT_VERIFIED', 'Verify your email before finishing.'));
    }
    if (!draft.consent.shareCheckpointLogsWithWard) {
      return err(
        createAppError(
          'VALIDATION_ERROR',
          'Checkpoint log sharing with ward coordinators is required for trek safety.'
        )
      );
    }

    const fbUser = getFirebaseAuth().currentUser;
    if (!fbUser) {
      return err(
        createAppError(
          'AUTH_SESSION_EXPIRED',
          'Your sign-up session ended. Go back and start again.'
        )
      );
    }

    const fullName = draft.account.fullName.trim();
    try {
      await updateProfile(fbUser, { displayName: fullName });
    } catch {
      // Display name is cosmetic; the profile below is what matters.
    }

    let idToken: string;
    try {
      idToken = await fbUser.getIdToken();
    } catch (error) {
      return err(mapFirebaseAuthError(error));
    }
    const res = await apiRequest<UserResponse>('/v1/me', {
      method: 'POST',
      idToken,
      body: {
        fullName,
        safetyProfile: {
          ...draft.safetyProfile,
          bloodType: draft.safetyProfile.bloodType ?? null,
          medicalNotes: draft.safetyProfile.medicalNotes ?? null,
        },
        consent: { ...draft.consent, policyVersion: APP_CONFIG.policyVersion },
      },
    });
    if (!res.ok) return res;
    return ok(await this.signedIn(fbUser, res.value.user));
  }

  async resetPassword(): Promise<Result<void, AppError>> {
    // Firebase resets passwords from its emailed link; the app never sets it directly.
    return err(
      createAppError('VALIDATION_ERROR', 'Use the link in the reset email to choose a new password.')
    );
  }
}

export const firebaseAuthService = new FirebaseAuthService();
