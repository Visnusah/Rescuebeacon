import { create } from 'zustand';
import type { AppError } from '@/core/errors/AppError';
import {
  createEmptyRegistrationDraft,
  type AuthSession,
  type LoginInput,
  type OtpChallenge,
  type OtpPurpose,
  type RegistrationDraft,
  type User,
} from '@/domain/entities';
import type { SafetyProfileEditInput } from '@/domain/validators/profile.validators';
import { authRepository } from '@/services/auth';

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
  signOut: () => Promise<void>;
  /** Phase 6: returns an error message, or null when saved. */
  updateSafetyProfile: (input: SafetyProfileEditInput) => Promise<string | null>;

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
