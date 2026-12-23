import { APP_CONFIG } from '@/core/config/env';
import { createAppError, type AppError } from '@/core/errors/AppError';
import { safeBiometrics } from '@/core/platform/biometrics';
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
  applySafetyProfileEdit,
  safetyProfileEditError,
  validateEmailChange,
  type EmailChangeInput,
  type SafetyProfileEdit,
} from '@/domain/validators/profile.validators';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  validateEmail,
  validateFullName,
  validateOtpCode,
} from '@/domain/validators/auth.validators';

const STORAGE_KEYS = {
  users: 'rb.demo.users.v1',
  session: 'rb.demo.session.v1',
  lastUserId: 'rb.demo.lastUserId.v1',
  /** Set by a finished sign-in or sign-up, and kept after signing out. */
  accountUsed: 'rb.account.used.v1',
} as const;

interface StoredDemoUserRecord {
  user: User;
  password: string;
}

interface ActiveOtpRecord {
  challenge: OtpChallenge;
  code: string;
  verified: boolean;
}

/** Stand-in for the Google account picker, so both paths can be tried offline. */
const DEMO_GOOGLE_ACCOUNT = { fullName: 'Pema Sherpa', email: 'pema.sherpa@example.com' } as const;

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

function createSeedDemoUser(): StoredDemoUserRecord {
  const now = new Date().toISOString();
  return {
    password: 'AlpineRidge#42',
    user: {
      id: 'usr_demo_aarav',
      firebaseUid: null,
      role: 'traveler',
      fullName: 'Aarav Khadka',
      email: 'aarav.khadka@trailmail.org',
      emailVerified: true,
      biometricsEnabled: true,
      checkpointAssigned: null,
      safetyProfile: {
        phone: '+977 984-112-8890',
        emergencyContact: {
          nameAndRelation: 'Maya Khadka (Sister)',
          phone: '+977 980-445-1029',
          email: 'maya.khadka@trailmail.org',
        },
        altitudeExperience: 'moderate_3000_4500',
        bloodType: 'O+',
        medicalNotes: 'No known allergies',
      },
      privacyConsent: {
        shareCheckpointLogsWithWard: true,
        allowGroupMembersToSeeStatus: true,
        includeBatteryLevelInLogs: true,
        acceptedAt: now,
        policyVersion: APP_CONFIG.policyVersion,
      },
      createdAt: now,
      updatedAt: now,
    },
  };
}

function buildSession(userId: string): AuthSession {
  const now = Date.now();
  return {
    sessionId: createId('sess'),
    userId,
    mode: 'demo',
    accessToken: `demo_tok_${userId}_${now}`,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

function generateSixDigitOtp(useFixedInitial: boolean): string {
  if (useFixedInitial) {
    return APP_CONFIG.otp.demoFallbackCode;
  }
  const n = Math.floor(100000 + Math.random() * 900000);
  return String(n);
}

class DemoAuthService implements IAuthRepository {
  private otpStore = new Map<string, ActiveOtpRecord>();
  private hasIssuedFirstOtp = false;

  private async loadUsers(): Promise<StoredDemoUserRecord[]> {
    const existing = await safeStorage.getJson<StoredDemoUserRecord[]>(STORAGE_KEYS.users);
    if (existing && Array.isArray(existing) && existing.length > 0) {
      return existing;
    }
    const seeded = [createSeedDemoUser()];
    await safeStorage.setJson(STORAGE_KEYS.users, seeded);
    return seeded;
  }

  private async saveUsers(users: StoredDemoUserRecord[]): Promise<void> {
    await safeStorage.setJson(STORAGE_KEYS.users, users);
  }

  async hydrateSession(): Promise<Result<AuthStateSnapshot, AppError>> {
    try {
      const [users, session, accountFlag] = await Promise.all([
        this.loadUsers(),
        safeStorage.getJson<AuthSession>(STORAGE_KEYS.session),
        safeStorage.getString(STORAGE_KEYS.accountUsed),
      ]);

      const hasUsedAccount = accountFlag === 'true';

      if (!session) {
        return ok({ user: null, session: null, hasUsedAccount });
      }

      const match = users.find((record) => record.user.id === session.userId);
      if (!match) {
        await safeStorage.remove(STORAGE_KEYS.session);
        return ok({ user: null, session: null, hasUsedAccount });
      }

      await safeStorage.setString(STORAGE_KEYS.accountUsed, 'true');
      return ok({
        user: match.user,
        session,
        hasUsedAccount: true,
      });
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to restore local session.', { cause }));
    }
  }

  async forgetAccountUsed(): Promise<Result<void, AppError>> {
    await safeStorage.remove(STORAGE_KEYS.accountUsed);
    return ok(undefined);
  }

  async signIn(input: LoginInput): Promise<Result<SignInResponse, AppError>> {
    const emailError = validateEmail(input.email);
    if (emailError) {
      return err(createAppError('VALIDATION_ERROR', emailError, { field: 'email' }));
    }
    if (!input.password) {
      return err(
        createAppError('VALIDATION_ERROR', 'Please enter your password.', { field: 'password' })
      );
    }

    const normalized = normalizeEmail(input.email);
    const users = await this.loadUsers();
    const found = users.find((r) => normalizeEmail(r.user.email) === normalized);

    if (!found || found.password !== input.password) {
      return err(
        createAppError(
          'AUTH_INVALID_CREDENTIALS',
          'Email or password is incorrect. Try the demo account or reset your password.'
        )
      );
    }

    const session = buildSession(found.user.id);
    await Promise.all([
      safeStorage.setJson(STORAGE_KEYS.session, session),
      safeStorage.setString(STORAGE_KEYS.lastUserId, found.user.id),
      safeStorage.setString(STORAGE_KEYS.accountUsed, 'true'),
    ]);

    return ok({ user: found.user, session });
  }

  async signInWithBiometrics(): Promise<Result<SignInResponse, AppError>> {
    const availability = await safeBiometrics.getAvailability();
    const users = await this.loadUsers();
    const lastUserId = await safeStorage.getString(STORAGE_KEYS.lastUserId);
    const targetRecord =
      users.find((u) => u.user.id === lastUserId) ?? users[0];

    if (!targetRecord) {
      return err(
        createAppError('AUTH_ACCOUNT_NOT_FOUND', 'No demo profile found on this device yet.')
      );
    }

    if (availability.available) {
      const authResult = await safeBiometrics.authenticate(
        `Sign in to RescueBeacon as ${targetRecord.user.fullName}`
      );
      if (!authResult.success) {
        return err(
          createAppError(
            authResult.cancelled ? 'AUTH_BIOMETRICS_CANCELLED' : 'AUTH_BIOMETRICS_UNAVAILABLE',
            authResult.cancelled
              ? `${availability.label} was cancelled.`
              : `${availability.label} did not verify. Use your email and password.`
          )
        );
      }
    } else {
      return err(
        createAppError(
          'AUTH_BIOMETRICS_UNAVAILABLE',
          `${availability.label} is not enrolled on this device/simulator. Sign in with your demo email & password instead.`
        )
      );
    }

    const session = buildSession(targetRecord.user.id);
    await Promise.all([
      safeStorage.setJson(STORAGE_KEYS.session, session),
      safeStorage.setString(STORAGE_KEYS.lastUserId, targetRecord.user.id),
      safeStorage.setString(STORAGE_KEYS.accountUsed, 'true'),
    ]);

    return ok({ user: targetRecord.user, session });
  }

  /** First use asks for the safety profile, like a new Google account; later uses sign straight in. */
  async signInWithGoogle(): Promise<Result<GoogleSignInOutcome, AppError>> {
    const users = await this.loadUsers();
    const found = users.find((r) => r.user.email === DEMO_GOOGLE_ACCOUNT.email);
    if (!found) return ok({ status: 'needs_profile', ...DEMO_GOOGLE_ACCOUNT });

    const session = buildSession(found.user.id);
    await Promise.all([
      safeStorage.setJson(STORAGE_KEYS.session, session),
      safeStorage.setString(STORAGE_KEYS.lastUserId, found.user.id),
      safeStorage.setString(STORAGE_KEYS.accountUsed, 'true'),
    ]);
    return ok({ status: 'signed_in', user: found.user, session });
  }

  async updateSafetyProfile(
    userId: string,
    edit: SafetyProfileEdit
  ): Promise<Result<User, AppError>> {
    const record = (await this.loadUsers()).find((r) => r.user.id === userId);
    const invalid = safetyProfileEditError(record?.user.safetyProfile ?? null, edit);
    if (invalid) return err(createAppError('VALIDATION_ERROR', invalid));
    return this.patchUser(userId, (user) => ({
      ...user,
      safetyProfile: applySafetyProfileEdit(user.safetyProfile, edit),
    }));
  }

  async canChangeEmail(userId: string): Promise<boolean> {
    // Demo Google accounts are stored without a password.
    return (await this.loadUsers()).some((r) => r.user.id === userId && r.password !== '');
  }

  async requestEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<PendingEmailChange, AppError>> {
    const users = await this.loadUsers();
    const record = users.find((r) => r.user.id === userId);
    if (!record) {
      return err(createAppError('AUTH_SESSION_EXPIRED', 'Sign in again to change your email.'));
    }
    const errors = validateEmailChange(input, record.user.email);
    const invalid = errors ? Object.values(errors)[0] : null;
    if (invalid) return err(createAppError('VALIDATION_ERROR', invalid));
    if (record.password !== input.password) {
      return err(createAppError('AUTH_INVALID_CREDENTIALS', 'That password is incorrect.'));
    }
    const newEmail = normalizeEmail(input.newEmail);
    if (users.some((r) => normalizeEmail(r.user.email) === newEmail)) {
      return err(createAppError('AUTH_ACCOUNT_EXISTS', 'Another account already uses this email.'));
    }
    return ok({ newEmail, simulated: true });
  }

  /** No email exists in demo mode, so confirming always counts as "link opened". */
  async confirmEmailChange(
    userId: string,
    input: EmailChangeInput
  ): Promise<Result<SignInResponse, AppError>> {
    const saved = await this.patchUser(userId, (user) => ({
      ...user,
      email: normalizeEmail(input.newEmail),
      emailVerified: true,
    }));
    if (!saved.ok) return saved;
    const session = buildSession(userId);
    await safeStorage.setJson(STORAGE_KEYS.session, session);
    return ok({ user: saved.value, session });
  }

  async updateAvatar(userId: string, photo: AvatarPhoto | null): Promise<Result<User, AppError>> {
    return this.patchUser(userId, (user) => ({
      ...user,
      avatarUrl: photo ? `data:image/jpeg;base64,${photo.base64}` : null,
    }));
  }

  private async patchUser(
    userId: string,
    change: (user: User) => User
  ): Promise<Result<User, AppError>> {
    try {
      const users = await this.loadUsers();
      const index = users.findIndex((r) => r.user.id === userId);
      const record = users[index];
      if (!record) {
        return err(createAppError('AUTH_ACCOUNT_NOT_FOUND', 'Sign in again to edit your profile.'));
      }
      const user: User = { ...change(record.user), updatedAt: new Date().toISOString() };
      const next = [...users];
      next[index] = { ...record, user };
      await this.saveUsers(next);
      return ok(user);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to save your profile on this device.', { cause }));
    }
  }

  async signOut(): Promise<Result<void, AppError>> {
    await safeStorage.remove(STORAGE_KEYS.session);
    return ok(undefined);
  }

  async requestOtp(params: {
    email: string;
    purpose: OtpPurpose;
  }): Promise<Result<OtpChallenge, AppError>> {
    const emailError = validateEmail(params.email);
    if (emailError) {
      return err(createAppError('VALIDATION_ERROR', emailError, { field: 'email' }));
    }

    const normalized = normalizeEmail(params.email);
    const users = await this.loadUsers();
    const existing = users.find((r) => normalizeEmail(r.user.email) === normalized);

    if (params.purpose === 'email_verification' && existing) {
      return err(
        createAppError(
          'AUTH_ACCOUNT_EXISTS',
          'An account with this email already exists. Try logging in instead.',
          { field: 'email' }
        )
      );
    }

    if (params.purpose === 'password_reset' && !existing) {
      return err(
        createAppError(
          'AUTH_ACCOUNT_NOT_FOUND',
          'No RescueBeacon account found for that email address.',
          { field: 'email' }
        )
      );
    }

    const code = generateSixDigitOtp(!this.hasIssuedFirstOtp);
    this.hasIssuedFirstOtp = true;

    const now = Date.now();
    const challenge: OtpChallenge = {
      challengeId: createId('otp'),
      email: normalized,
      purpose: params.purpose,
      delivery: 'code',
      codeLength: 6,
      expiresAt: new Date(now + APP_CONFIG.otp.expiryMinutes * 60 * 1000).toISOString(),
      resendAvailableAt: new Date(now + APP_CONFIG.otp.resendCooldownSeconds * 1000).toISOString(),
      attemptsRemaining: APP_CONFIG.otp.maxAttempts,
      demoHintCode: code,
    };

    this.otpStore.set(challenge.challengeId, {
      challenge,
      code,
      verified: false,
    });

    return ok(challenge);
  }

  async verifyOtp(params: {
    challengeId: string;
    email: string;
    purpose: OtpPurpose;
    code: string;
  }): Promise<Result<void, AppError>> {
    const formatError = validateOtpCode(params.code);
    if (formatError) {
      return err(createAppError('VALIDATION_ERROR', formatError, { field: 'otp' }));
    }

    const record = this.otpStore.get(params.challengeId);
    if (!record) {
      return err(
        createAppError(
          'AUTH_OTP_EXPIRED',
          'Verification code expired. Please request a new code.'
        )
      );
    }

    if (
      record.challenge.email !== normalizeEmail(params.email) ||
      record.challenge.purpose !== params.purpose
    ) {
      return err(
        createAppError('AUTH_OTP_INVALID', 'Verification session mismatch. Request a new code.')
      );
    }

    if (Date.now() > new Date(record.challenge.expiresAt).getTime()) {
      this.otpStore.delete(params.challengeId);
      return err(
        createAppError('AUTH_OTP_EXPIRED', 'Code expired. Tap Resend code to get a fresh one.')
      );
    }

    if (record.challenge.attemptsRemaining <= 0) {
      return err(
        createAppError(
          'AUTH_OTP_LOCKED',
          'Too many incorrect attempts. Please request a new verification code.'
        )
      );
    }

    if (params.code.trim() !== record.code) {
      const remaining = record.challenge.attemptsRemaining - 1;
      record.challenge = { ...record.challenge, attemptsRemaining: remaining };
      return err(
        createAppError(
          'AUTH_OTP_INVALID',
          `Incorrect code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`
        )
      );
    }

    record.verified = true;
    return ok(undefined);
  }

  async completeRegistration(
    draft: RegistrationDraft
  ): Promise<Result<SignInResponse, AppError>> {
    const nameError = validateFullName(draft.account.fullName);
    if (nameError) {
      return err(createAppError('VALIDATION_ERROR', nameError, { field: 'fullName' }));
    }

    const emailError = validateEmail(draft.account.email);
    if (emailError) {
      return err(createAppError('VALIDATION_ERROR', emailError, { field: 'email' }));
    }

    const withGoogle = draft.provider === 'google';
    const strength = evaluatePasswordStrength(draft.account.password);
    if (!withGoogle && !strength.isAcceptable) {
      return err(
        createAppError(
          'VALIDATION_ERROR',
          'Password must be at least 8 characters.',
          { field: 'password' }
        )
      );
    }

    if (!withGoogle && !draft.emailVerified) {
      return err(
        createAppError('AUTH_OTP_INVALID', 'Please verify your email code before finishing.')
      );
    }

    if (!draft.consent.shareCheckpointLogsWithWard) {
      return err(
        createAppError(
          'VALIDATION_ERROR',
          'Checkpoint log sharing with ward coordinators is required for trek safety.'
        )
      );
    }

    const normalizedEmail = normalizeEmail(draft.account.email);
    const users = await this.loadUsers();
    const duplicate = users.find((r) => normalizeEmail(r.user.email) === normalizedEmail);
    if (duplicate) {
      return err(
        createAppError('AUTH_ACCOUNT_EXISTS', 'An account with this email already exists.')
      );
    }

    const now = new Date().toISOString();
    const newUser: User = {
      id: createId('usr'),
      firebaseUid: null,
      role: 'traveler',
      fullName: draft.account.fullName.trim(),
      email: normalizedEmail,
      emailVerified: true,
      biometricsEnabled: true,
      checkpointAssigned: null,
      safetyProfile: {
        phone: draft.safetyProfile.phone.trim(),
        emergencyContact: {
          nameAndRelation: draft.safetyProfile.emergencyContact.nameAndRelation.trim(),
          phone: draft.safetyProfile.emergencyContact.phone.trim(),
          email: normalizeEmail(draft.safetyProfile.emergencyContact.email),
        },
        altitudeExperience: draft.safetyProfile.altitudeExperience,
        bloodType: draft.safetyProfile.bloodType ?? null,
        medicalNotes: draft.safetyProfile.medicalNotes ?? null,
      },
      privacyConsent: {
        ...draft.consent,
        acceptedAt: now,
        policyVersion: APP_CONFIG.policyVersion,
      },
      createdAt: now,
      updatedAt: now,
    };

    const nextUsers = [...users, { user: newUser, password: draft.account.password }];
    await this.saveUsers(nextUsers);

    const session = buildSession(newUser.id);
    await Promise.all([
      safeStorage.setJson(STORAGE_KEYS.session, session),
      safeStorage.setString(STORAGE_KEYS.lastUserId, newUser.id),
      safeStorage.setString(STORAGE_KEYS.accountUsed, 'true'),
    ]);

    return ok({ user: newUser, session });
  }

  async resetPassword(params: {
    email: string;
    challengeId: string;
    newPassword: string;
  }): Promise<Result<void, AppError>> {
    const otpRecord = this.otpStore.get(params.challengeId);
    if (!otpRecord || !otpRecord.verified) {
      return err(
        createAppError(
          'AUTH_OTP_INVALID',
          'Please verify your 6-digit reset code before changing your password.'
        )
      );
    }

    const strength = evaluatePasswordStrength(params.newPassword);
    if (!strength.isAcceptable) {
      return err(
        createAppError('VALIDATION_ERROR', 'New password must be at least 8 characters.')
      );
    }

    const normalized = normalizeEmail(params.email);
    const users = await this.loadUsers();
    const index = users.findIndex((r) => normalizeEmail(r.user.email) === normalized);
    if (index === -1) {
      return err(createAppError('AUTH_ACCOUNT_NOT_FOUND', 'Account not found.'));
    }

    const updated = [...users];
    updated[index] = {
      ...updated[index],
      password: params.newPassword,
      user: {
        ...updated[index].user,
        updatedAt: new Date().toISOString(),
      },
    };

    await this.saveUsers(updated);
    this.otpStore.delete(params.challengeId);
    return ok(undefined);
  }
}

export const demoAuthService: IAuthRepository = new DemoAuthService();
