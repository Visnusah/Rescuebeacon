export type UserRole = 'traveler' | 'shop_viewer' | 'coordinator' | 'admin';

export type AltitudeExperience =
  | 'first_time'
  | 'moderate_3000_4500'
  | 'experienced_4500_plus';

export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-'
  | 'unknown';

export interface EmergencyContact {
  readonly nameAndRelation: string;
  readonly phone: string;
  readonly email: string;
}

export interface SafetyProfile {
  readonly phone: string;
  readonly emergencyContact: EmergencyContact;
  readonly altitudeExperience: AltitudeExperience;
  readonly bloodType: BloodType | null;
  readonly medicalNotes: string | null;
}

/** A picked profile photo: square JPEG, already shrunk, base64 without the data: prefix. */
export interface AvatarPhoto {
  readonly base64: string;
}

export interface PrivacyConsent {
  readonly shareCheckpointLogsWithWard: boolean;
  readonly allowGroupMembersToSeeStatus: boolean;
  readonly includeBatteryLevelInLogs: boolean;
  readonly acceptedAt: string;
  readonly policyVersion: string;
}

export interface User {
  readonly id: string;
  readonly firebaseUid: string | null;
  readonly role: UserRole;
  readonly fullName: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly biometricsEnabled: boolean;
  readonly checkpointAssigned: string | null;
  /** Missing on profiles cached before photos existed. */
  readonly avatarUrl?: string | null;
  readonly safetyProfile: SafetyProfile | null;
  readonly privacyConsent: PrivacyConsent | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const ALTITUDE_EXPERIENCE_OPTIONS: readonly {
  id: AltitudeExperience;
  label: string;
}[] = [
  { id: 'first_time', label: 'First time' },
  { id: 'moderate_3000_4500', label: '3,000–4,500m' },
  { id: 'experienced_4500_plus', label: '4,500m+' },
];
