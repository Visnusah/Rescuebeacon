import type { ActiveTrek } from '../entities/trekPlan.entity';
import type { BloodType, SafetyProfile, User } from '../entities/user.entity';
import {
  normalizeEmail,
  toMobile10,
  validateEmail,
  validateMobile10,
  validatePhone,
} from './auth.validators';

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

/** Profile → Your details. */
export interface PersonalDetailsInput {
  readonly phone: string;
  readonly bloodType: BloodType | null;
  readonly medicalNotes: string;
}

/** Profile → Emergency contact. */
export interface EmergencyContactInput {
  readonly name: string;
  readonly phone: string;
  readonly email: string;
}

/** Each card saves on its own and leaves the other one's fields alone. */
export type SafetyProfileEdit =
  | { readonly section: 'personal'; readonly input: PersonalDetailsInput }
  | { readonly section: 'contact'; readonly input: EmergencyContactInput };

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

function orNull<T>(errors: FieldErrors<T>): FieldErrors<T> | null {
  return Object.keys(errors).length > 0 ? errors : null;
}

function tidy(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function toPersonalDetailsInput(profile: SafetyProfile | null): PersonalDetailsInput {
  return {
    phone: profile?.phone ?? '',
    bloodType: profile?.bloodType ?? null,
    medicalNotes: profile?.medicalNotes ?? '',
  };
}

export function toEmergencyContactInput(profile: SafetyProfile | null): EmergencyContactInput {
  const contact = profile?.emergencyContact;
  const phone = contact?.phone ?? '';
  return {
    name: contact?.nameAndRelation ?? '',
    phone: toMobile10(phone) ?? phone,
    email: contact?.email ?? '',
  };
}

/** Field → message, or null when the edit can be saved. */
export function validatePersonalDetails(
  input: PersonalDetailsInput
): FieldErrors<PersonalDetailsInput> | null {
  const errors: FieldErrors<PersonalDetailsInput> = {};
  const phoneError = validatePhone(input.phone, 'Your contact number');
  if (phoneError) errors.phone = phoneError;
  if (input.bloodType !== null && !BLOOD_TYPE_OPTIONS.includes(input.bloodType)) {
    errors.bloodType = 'Pick a blood group.';
  }
  if (input.medicalNotes.trim().length > MEDICAL_NOTES_MAX) {
    errors.medicalNotes = `Keep medical notes under ${MEDICAL_NOTES_MAX} characters.`;
  }
  return orNull(errors);
}

/**
 * `savedPhone` is the number already on the profile. Numbers saved before the 10-digit rule stay
 * valid while untouched, so they don't block editing the name or email.
 */
export function validateEmergencyContact(
  input: EmergencyContactInput,
  savedPhone: string
): FieldErrors<EmergencyContactInput> | null {
  const errors: FieldErrors<EmergencyContactInput> = {};
  if (input.name.trim().length < 2) errors.name = 'Enter your emergency contact’s name.';
  const untouched = savedPhone.trim() !== '' && input.phone.trim() === savedPhone.trim();
  const phoneError = untouched ? null : validateMobile10(input.phone, 'Mobile number');
  if (phoneError) errors.phone = phoneError;
  if (validateEmail(input.email)) errors.email = 'Enter a valid email for your emergency contact.';
  return orNull(errors);
}

/** First problem with an edit, or null. */
export function safetyProfileEditError(
  existing: SafetyProfile | null,
  edit: SafetyProfileEdit
): string | null {
  const errors =
    edit.section === 'personal'
      ? validatePersonalDetails(edit.input)
      : validateEmergencyContact(edit.input, existing?.emergencyContact.phone ?? '');
  return errors ? (Object.values(errors)[0] ?? null) : null;
}

/** Applies a validated edit; everything the edited card doesn't show is kept. */
export function applySafetyProfileEdit(
  existing: SafetyProfile | null,
  edit: SafetyProfileEdit
): SafetyProfile {
  const base: SafetyProfile = existing ?? {
    phone: '',
    emergencyContact: { nameAndRelation: '', phone: '', email: '' },
    altitudeExperience: 'first_time',
    bloodType: null,
    medicalNotes: null,
  };
  if (edit.section === 'personal') {
    const { phone, bloodType, medicalNotes } = edit.input;
    return { ...base, phone: phone.trim(), bloodType, medicalNotes: tidy(medicalNotes) || null };
  }
  const { name, phone, email } = edit.input;
  return {
    ...base,
    emergencyContact: {
      nameAndRelation: tidy(name),
      phone: toMobile10(phone) ?? phone.trim(),
      email: normalizeEmail(email),
    },
  };
}

export interface EmailChangeInput {
  readonly newEmail: string;
  /** Current password: proves it is the account owner before the address moves. */
  readonly password: string;
}

export function validateEmailChange(
  input: EmailChangeInput,
  currentEmail: string
): FieldErrors<EmailChangeInput> | null {
  const errors: FieldErrors<EmailChangeInput> = {};
  const emailError = validateEmail(input.newEmail);
  if (emailError) errors.newEmail = emailError;
  else if (normalizeEmail(input.newEmail) === normalizeEmail(currentEmail)) {
    errors.newEmail = 'That’s already your email address.';
  }
  if (!input.password) errors.password = 'Please enter your password.';
  return orNull(errors);
}

export function formatBloodType(bloodType: BloodType | null | undefined): string {
  if (!bloodType) return 'Not set';
  return bloodType === 'unknown' ? 'Unknown' : bloodType;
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
