import { create } from 'zustand';
import type { AppError } from '@/core/errors/AppError';
import {
  createEmptyRegistrationDraft,
  type AuthSession,
  type AvatarPhoto,
  type LoginInput,
  type OtpChallenge,
  type OtpPurpose,
  type RegistrationDraft,
  type User,
} from '@/domain/entities';
import type { SafetyProfileEditInput } from '@/domain/validators/profile.validators';
import { authRepository } from '@/services/auth';

export type GoogleSignInStatus = 'signed_in' | 'needs_profile' | 'cancelled' | 'failed';

interface AuthStoreState {
  isHydrated: boolean;
  isBusy: boolean;
  hasCompletedOnboarding: boolean;
  user: User | null;
  session: AuthSession | null;
  registrationDraft: RegistrationDraft;
  lastError: AppError | null;

  hydrate: () => Promise<void>;
  clearError: () => void;
  completeOnboarding: () => Promise<void>;
  replayOnboarding: () => Promise<void>;

  signIn: (input: LoginInput) => Promise<boolean>;
  signInWithBiometrics: () => Promise<boolean>;
  /** `needs_profile` leaves a Google draft ready for the sign-up screen. */
  signInWithGoogle: () => Promise<GoogleSignInStatus>;
  signOut: () => Promise<void>;
  /** Phase 6: returns an error message, or null when saved. */
  updateSafetyProfile: (input: SafetyProfileEditInput) => Promise<string | null>;

  /** Sets (or, with null, removes) the profile photo; error message or null. */
  updateAvatar: (photo: AvatarPhoto | null) => Promise<string | null>;

  updateRegistrationDraft: (
    updater: (prev: RegistrationDraft) => RegistrationDraft
  ) => void;
  resetRegistrationDraft: () => void;

  requestOtp: (
    email: string,
    purpose: OtpPurpose,
    password?: string
  ) => Promise<OtpChallenge | null>;
  verifyOtp: (params: {
    challengeId: string;
    email: string;
    purpose: OtpPurpose;
    code: string;
  }) => Promise<boolean>;
  completeRegistration: () => Promise<boolean>;
  resetPassword: (params: {
    email: string;
    challengeId: string;
    newPassword: string;
  }) => Promise<boolean>;
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  isHydrated: false,
  isBusy: false,
  hasCompletedOnboarding: false,
  user: null,
  session: null,
  registrationDraft: createEmptyRegistrationDraft(),
  lastError: null,

  hydrate: async () => {
    const res = await authRepository.hydrateSession();
    if (res.ok) {
      set({
        isHydrated: true,
        user: res.value.user,
        session: res.value.session,
        hasCompletedOnboarding: res.value.hasCompletedOnboarding,
      });
    } else {
      set({ isHydrated: true, lastError: res.error });
    }
  },

  clearError: () => set({ lastError: null }),

  completeOnboarding: async () => {
    await authRepository.markOnboardingComplete();
    set({ hasCompletedOnboarding: true });
  },

  replayOnboarding: async () => {
    await authRepository.resetOnboardingForDemo();
    set({ hasCompletedOnboarding: false });
  },

  signIn: async (input) => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.signIn(input);
    if (res.ok) {
      set({
        isBusy: false,
        user: res.value.user,
        session: res.value.session,
        hasCompletedOnboarding: true,
      });
      return true;
    }
    set({ isBusy: false, lastError: res.error });
    return false;
  },

  signInWithBiometrics: async () => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.signInWithBiometrics();
    if (res.ok) {
      set({
        isBusy: false,
        user: res.value.user,
        session: res.value.session,
        hasCompletedOnboarding: true,
      });
      return true;
    }
    set({ isBusy: false, lastError: res.error });
    return false;
  },

  signInWithGoogle: async () => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.signInWithGoogle();
    if (!res.ok) {
      set({ isBusy: false, lastError: res.error });
      return 'failed';
    }
    const outcome = res.value;
    if (outcome.status === 'signed_in') {
      set({
        isBusy: false,
        user: outcome.user,
        session: outcome.session,
        hasCompletedOnboarding: true,
      });
    } else if (outcome.status === 'needs_profile') {
      const empty = createEmptyRegistrationDraft();
      set({
        isBusy: false,
        registrationDraft: {
          ...empty,
          provider: 'google',
          emailVerified: true,
          account: { ...empty.account, fullName: outcome.fullName, email: outcome.email },
        },
      });
    } else {
      set({ isBusy: false });
    }
    return outcome.status;
  },

  updateSafetyProfile: async (input) => {
    const userId = get().user?.id;
    if (!userId) return 'Sign in again to edit your profile.';
    set({ isBusy: true, lastError: null });
    const res = await authRepository.updateSafetyProfile(userId, input);
    if (!res.ok) {
      set({ isBusy: false });
      return res.error.message;
    }
    set({ isBusy: false, user: res.value });
    return null;
  },

  updateAvatar: async (photo) => {
    const userId = get().user?.id;
    if (!userId) return 'Sign in again to change your photo.';
    set({ isBusy: true, lastError: null });
    const res = await authRepository.updateAvatar(userId, photo);
    if (!res.ok) {
      set({ isBusy: false });
      return res.error.message;
    }
    set({ isBusy: false, user: res.value });
    return null;
  },

  signOut: async () => {
    set({ isBusy: true, lastError: null });
    await authRepository.signOut();
    set({ isBusy: false, user: null, session: null });
  },

  updateRegistrationDraft: (updater) =>
    set((state) => ({
      registrationDraft: updater(state.registrationDraft),
    })),

  resetRegistrationDraft: () =>
    set({ registrationDraft: createEmptyRegistrationDraft(), lastError: null }),

  requestOtp: async (email, purpose, password) => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.requestOtp({ email, purpose, password });
    if (res.ok) {
      set({ isBusy: false });
      return res.value;
    }
    set({ isBusy: false, lastError: res.error });
    return null;
  },

  verifyOtp: async (params) => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.verifyOtp(params);
    if (res.ok) {
      set({ isBusy: false });
      return true;
    }
    set({ isBusy: false, lastError: res.error });
    return false;
  },

  completeRegistration: async () => {
    set({ isBusy: true, lastError: null });
    const draft = get().registrationDraft;
    const res = await authRepository.completeRegistration(draft);
    if (res.ok) {
      set({
        isBusy: false,
        user: res.value.user,
        session: res.value.session,
        hasCompletedOnboarding: true,
        registrationDraft: createEmptyRegistrationDraft(),
      });
      return true;
    }
    set({ isBusy: false, lastError: res.error });
    return false;
  },

  resetPassword: async (params) => {
    set({ isBusy: true, lastError: null });
    const res = await authRepository.resetPassword(params);
    if (res.ok) {
      set({ isBusy: false });
      return true;
    }
    set({ isBusy: false, lastError: res.error });
    return false;
  },
}));
