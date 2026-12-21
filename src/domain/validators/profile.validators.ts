import type { ActiveTrek } from '../entities/trekPlan.entity';
import type { BloodType, SafetyProfile, User } from '../entities/user.entity';
import { validatePhone } from './auth.validators';

/**
 * Phase 6 — Profile & Settings (pure): editing the safety profile and the labels
 * shown on the Profile tab.
 */

export const BLOOD_TYPE_OPTIONS: readonly BloodType[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'unknown',
];

export const MEDICAL_NOTES_MAX = 280;

export interface SafetyProfileEditInput {
  readonly emergencyContactName: string;
  readonly emergencyContactPhone: string;
  readonly bloodType: BloodType | null;
  readonly medicalNotes: string;
}

export type SafetyProfileEditErrors = Partial<Record<keyof SafetyProfileEditInput, string>>;

export function safetyProfileToEditInput(profile: SafetyProfile | null): SafetyProfileEditInput {
  return {
    emergencyContactName: profile?.emergencyContact.nameAndRelation ?? '',
    emergencyContactPhone: profile?.emergencyContact.phone ?? '',
    bloodType: profile?.bloodType ?? null,
    medicalNotes: profile?.medicalNotes ?? '',
  };
}

/** Field → message, or null when the edit can be saved. */
export function validateSafetyProfileEdit(
  input: SafetyProfileEditInput
): SafetyProfileEditErrors | null {
  const errors: SafetyProfileEditErrors = {};
  if (input.emergencyContactName.trim().length < 2) {
    errors.emergencyContactName = 'Enter your emergency contact’s name.';
  }
  const phoneError = validatePhone(input.emergencyContactPhone, 'Emergency contact phone');
  if (phoneError) errors.emergencyContactPhone = phoneError;
  if (input.bloodType !== null && !BLOOD_TYPE_OPTIONS.includes(input.bloodType)) {
    errors.bloodType = 'Pick a blood type.';
  }
  if (input.medicalNotes.trim().length > MEDICAL_NOTES_MAX) {
    errors.medicalNotes = `Keep medical notes under ${MEDICAL_NOTES_MAX} characters.`;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

/**
 * Applies a validated edit. Fields the sheet doesn't edit (own phone, altitude,
 * contact email) are kept from the existing profile.
 */
export function applySafetyProfileEdit(
  existing: SafetyProfile | null,
  input: SafetyProfileEditInput
): SafetyProfile {
  const notes = input.medicalNotes.trim().replace(/\s+/g, ' ');
  return {
    phone: existing?.phone ?? '',
    altitudeExperience: existing?.altitudeExperience ?? 'first_time',
    emergencyContact: {
      nameAndRelation: input.emergencyContactName.trim().replace(/\s+/g, ' '),
      phone: input.emergencyContactPhone.trim(),
      email: existing?.emergencyContact.email ?? '',
    },
    bloodType: input.bloodType,
    medicalNotes: notes.length > 0 ? notes : null,
  };
}

export function formatBloodType(bloodType: BloodType | null | undefined): string {
  if (!bloodType) return 'Not set';
  return bloodType === 'unknown' ? 'Unknown' : bloodType;
}

export function formatEmergencyContact(profile: SafetyProfile | null | undefined): string {
  const contact = profile?.emergencyContact;
  if (!contact?.nameAndRelation) return 'Not set';
  return contact.phone ? `${contact.nameAndRelation} · ${contact.phone}` : contact.nameAndRelation;
}

/** Header line under the name: "Leader · +977 …" while leading a trek, else "Traveler · …". */
export function profileSubtitle(
  user: Pick<User, 'id' | 'role' | 'safetyProfile'>,
  activeTrek: Pick<ActiveTrek, 'group'> | null
): string {
  const member = activeTrek?.group.members.find((m) => m.memberUserId === user.id);
  const role = member
    ? member.role === 'leader'
      ? 'Leader'
      : 'Hiker'
    : user.role === 'traveler'
      ? 'Traveler'
      : user.role.charAt(0).toUpperCase() + user.role.slice(1).replace(/_/g, ' ');
  const phone = user.safetyProfile?.phone?.trim();
  return phone ? `${role} · ${phone}` : role;
}
