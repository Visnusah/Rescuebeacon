import type {
  AltitudeExperience,
  EmergencyContact,
  PrivacyConsent,
  SafetyProfile,
  User,
} from './user.entity';

export type AuthProviderMode = 'demo' | 'firebase';

export type OtpPurpose = 'email_verification' | 'password_reset';

/** 'code' = 6-digit code typed in the app (demo); 'link' = email link (Firebase). */
export type OtpDelivery = 'code' | 'link';

export interface AuthSession {
  readonly sessionId: string;
  readonly userId: string;
  readonly mode: AuthProviderMode;
  readonly accessToken: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
}

export interface OtpChallenge {
  readonly challengeId: string;
  readonly email: string;
  readonly purpose: OtpPurpose;
  readonly delivery: OtpDelivery;
  readonly codeLength: 6;
  readonly expiresAt: string;
  readonly resendAvailableAt: string;
  readonly attemptsRemaining: number;
  /** Present only in demo mode so QA & Expo Go testers can verify OTP flows offline */
  readonly demoHintCode?: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface RegisterAccountInput {
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
}

/** How the account signs in. Google accounts skip the password and email steps. */
export type SignUpProvider = 'password' | 'google';

export interface RegistrationDraft {
  readonly provider: SignUpProvider;
  readonly account: RegisterAccountInput;
  readonly emailVerified: boolean;
  readonly otpChallenge: OtpChallenge | null;
  readonly safetyProfile: Omit<SafetyProfile, 'bloodType' | 'medicalNotes'> & {
    bloodType?: SafetyProfile['bloodType'];
    medicalNotes?: SafetyProfile['medicalNotes'];
  };
  readonly consent: Omit<PrivacyConsent, 'acceptedAt' | 'policyVersion'>;
}

export interface AuthStateSnapshot {
  readonly user: User | null;
  readonly session: AuthSession | null;
  /** Someone has signed in or finished sign-up on this phone; false means show onboarding. */
  readonly hasUsedAccount: boolean;
}

export function createEmptyRegistrationDraft(): RegistrationDraft {
  const emptyContact: EmergencyContact = {
    nameAndRelation: '',
    phone: '',
    email: '',
  };

  return {
    provider: 'password',
    account: {
      fullName: '',
      email: '',
      password: '',
    },
    emailVerified: false,
    otpChallenge: null,
    safetyProfile: {
      phone: '',
      emergencyContact: emptyContact,
      altitudeExperience: 'moderate_3000_4500' satisfies AltitudeExperience,
      bloodType: null,
      medicalNotes: null,
    },
    consent: {
      shareCheckpointLogsWithWard: true,
      allowGroupMembersToSeeStatus: true,
      includeBatteryLevelInLogs: true,
    },
  };
}
