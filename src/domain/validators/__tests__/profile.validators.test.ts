/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { GroupMember } from '../../entities/trek.entity';
import type { SafetyProfile } from '../../entities/user.entity';
import {
  applySafetyProfileEdit,
  formatBloodType,
  profileSubtitle,
  safetyProfileEditError,
  toEmergencyContactInput,
  toPersonalDetailsInput,
  validateEmailChange,
  validateEmergencyContact,
  validatePersonalDetails,
} from '../profile.validators';

const PROFILE: SafetyProfile = {
  phone: '+977 980-412-8890',
  emergencyContact: {
    nameAndRelation: 'Sita Khadka (Mother)',
    phone: '+977 984-112-0000',
    email: 'sita@example.org',
  },
  altitudeExperience: 'moderate_3000_4500',
  bloodType: 'O+',
  medicalNotes: 'No known allergies',
};

describe('your details', () => {
  it('round-trips the editable fields', () => {
    expect(toPersonalDetailsInput(PROFILE)).toEqual({
      phone: '+977 980-412-8890',
      bloodType: 'O+',
      medicalNotes: 'No known allergies',
    });
    expect(validatePersonalDetails(toPersonalDetailsInput(PROFILE))).toBeNull();
    expect(toPersonalDetailsInput(null)).toEqual({ phone: '', bloodType: null, medicalNotes: '' });
  });

  it('checks the number and note length', () => {
    const errors = validatePersonalDetails({
      phone: '12',
      bloodType: null,
      medicalNotes: 'x'.repeat(281),
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual(['medicalNotes', 'phone']);
  });

  it('leaves the emergency contact and altitude alone', () => {
    const next = applySafetyProfileEdit(PROFILE, {
      section: 'personal',
      input: { phone: ' 9801234567 ', bloodType: 'unknown', medicalNotes: '   ' },
    });
    expect(next).toEqual({
      ...PROFILE,
      phone: '9801234567',
      bloodType: 'unknown',
      medicalNotes: null,
    });
  });
});

describe('emergency contact', () => {
  const contact = { name: 'Maya Rai', phone: '9801234567', email: 'maya@example.org' };

  it('shows a saved +977 number as 10 digits', () => {
    expect(toEmergencyContactInput(PROFILE)).toEqual({
      name: 'Sita Khadka (Mother)',
      phone: '9841120000',
      email: 'sita@example.org',
    });
    expect(toEmergencyContactInput(null)).toEqual({ name: '', phone: '', email: '' });
  });

  it('needs a name, a 10-digit number and an email', () => {
    expect(validateEmergencyContact(contact, '')).toBeNull();
    const errors = validateEmergencyContact({ name: ' S ', phone: '98012', email: 'nope' }, '');
    expect(Object.keys(errors ?? {}).sort()).toEqual(['email', 'name', 'phone']);
    expect(errors?.phone).toBe('Mobile number should be 10 digits.');
  });

  it('accepts an older saved number only while it is untouched', () => {
    const older = '+44 7700 900123';
    expect(validateEmergencyContact({ ...contact, phone: older }, older)).toBeNull();
    expect(validateEmergencyContact({ ...contact, phone: `${older}4` }, older)?.phone).toBeDefined();
    expect(validateEmergencyContact({ ...contact, phone: '' }, '')?.phone).toBeDefined();
  });

  it('saves tidy values and leaves personal details alone', () => {
    const next = applySafetyProfileEdit(PROFILE, {
      section: 'contact',
      input: { name: '  Maya   Rai ', phone: '+977 980-123-4567', email: ' Maya@Example.org ' },
    });
    expect(next).toEqual({
      ...PROFILE,
      emergencyContact: {
        nameAndRelation: 'Maya Rai',
        phone: '9801234567',
        email: 'maya@example.org',
      },
    });
  });

  it('can be the first thing saved on an empty profile', () => {
    const edit = { section: 'contact', input: contact } as const;
    expect(safetyProfileEditError(null, edit)).toBeNull();
    expect(applySafetyProfileEdit(null, edit).phone).toBe('');
    expect(
      safetyProfileEditError(null, { section: 'contact', input: { ...contact, phone: '1' } })
    ).toBe('Mobile number should be 10 digits.');
  });
});

describe('email change', () => {
  it('needs a different, valid address and the password', () => {
    const now = 'asha@example.org';
    expect(validateEmailChange({ newEmail: 'new@example.org', password: 'x' }, now)).toBeNull();
    expect(validateEmailChange({ newEmail: ' ASHA@example.org', password: 'x' }, now)).toEqual({
      newEmail: 'That’s already your email address.',
    });
    const errors = validateEmailChange({ newEmail: 'nope', password: '' }, now);
    expect(Object.keys(errors ?? {}).sort()).toEqual(['newEmail', 'password']);
  });
});

describe('profile labels', () => {
  it('formats blood group', () => {
    expect(formatBloodType('O+')).toBe('O+');
    expect(formatBloodType('unknown')).toBe('Unknown');
    expect(formatBloodType(null)).toBe('Not set');
  });

  it('shows Leader while leading the active trek', () => {
    const user = { id: 'usr_1', role: 'traveler' as const, safetyProfile: PROFILE };
    const leader: GroupMember = {
      id: 'm1',
      name: 'A',
      hasApp: true,
      verifiedAtLastScan: true,
      role: 'leader',
      memberUserId: 'usr_1',
    };
    const trek = {
      group: {
        id: 'g',
        leaderUserId: 'usr_1',
        routeId: 'r',
        members: [leader],
        groupSize: 1,
        itineraryVersion: 1,
        status: 'active' as const,
        escalationLevel: 'green' as const,
        parentGroupId: null,
      },
    };
    expect(profileSubtitle(user, trek)).toBe('Leader · +977 980-412-8890');
    expect(profileSubtitle(user, null)).toBe('Traveler · +977 980-412-8890');
    expect(profileSubtitle({ ...user, role: 'shop_viewer', safetyProfile: null }, null)).toBe(
      'Shop viewer'
    );
  });
});
