/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { GroupMember } from '../../entities/trek.entity';
import type { SafetyProfile } from '../../entities/user.entity';
import {
  applySafetyProfileEdit,
  formatBloodType,
  formatEmergencyContact,
  profileSubtitle,
  safetyProfileToEditInput,
  validateSafetyProfileEdit,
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

describe('safety profile edit', () => {
  it('round-trips the editable fields', () => {
    expect(safetyProfileToEditInput(PROFILE)).toEqual({
      emergencyContactName: 'Sita Khadka (Mother)',
      emergencyContactPhone: '+977 984-112-0000',
      bloodType: 'O+',
      medicalNotes: 'No known allergies',
    });
    expect(safetyProfileToEditInput(null).emergencyContactName).toBe('');
  });

  it('validates name, phone and note length', () => {
    expect(validateSafetyProfileEdit(safetyProfileToEditInput(PROFILE))).toBeNull();
    const errors = validateSafetyProfileEdit({
      emergencyContactName: ' S ',
      emergencyContactPhone: '12',
      bloodType: null,
      medicalNotes: 'x'.repeat(281),
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual([
      'emergencyContactName',
      'emergencyContactPhone',
      'medicalNotes',
    ]);
  });

  it('applies an edit and keeps fields the sheet does not touch', () => {
    const next = applySafetyProfileEdit(PROFILE, {
      emergencyContactName: '  Maya   Rai ',
      emergencyContactPhone: ' 9801234567 ',
      bloodType: 'unknown',
      medicalNotes: '   ',
    });
    expect(next.emergencyContact).toEqual({
      nameAndRelation: 'Maya Rai',
      phone: '9801234567',
      email: 'sita@example.org',
    });
    expect(next.phone).toBe(PROFILE.phone);
    expect(next.altitudeExperience).toBe('moderate_3000_4500');
    expect(next.bloodType).toBe('unknown');
    expect(next.medicalNotes).toBeNull();
  });
});

describe('profile labels', () => {
  it('formats blood type and contact', () => {
    expect(formatBloodType('O+')).toBe('O+');
    expect(formatBloodType('unknown')).toBe('Unknown');
    expect(formatBloodType(null)).toBe('Not set');
    expect(formatEmergencyContact(PROFILE)).toBe('Sita Khadka (Mother) · +977 984-112-0000');
    expect(formatEmergencyContact(null)).toBe('Not set');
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
