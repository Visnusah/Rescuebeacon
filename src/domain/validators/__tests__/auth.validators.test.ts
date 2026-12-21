/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  validateEmail,
  validateFullName,
  validateOtpCode,
  validatePhone,
} from '../auth.validators';

describe('auth.validators', () => {
  it('normalizes email case and whitespace', () => {
    expect(normalizeEmail('  Aarav.Khadka@TrailMail.ORG ')).toBe('aarav.khadka@trailmail.org');
  });

  it('validates full name', () => {
    expect(validateFullName('')).not.toBeNull();
    expect(validateFullName('A')).not.toBeNull();
    expect(validateFullName('Aarav Khadka')).toBeNull();
  });

  it('validates email addresses', () => {
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('not-an-email')).not.toBeNull();
    expect(validateEmail('aarav.khadka@trailmail.org')).toBeNull();
  });

  it('evaluates password strength accurately', () => {
    expect(evaluatePasswordStrength('').score).toBe(0);
    expect(evaluatePasswordStrength('abc').isAcceptable).toBe(false);
    const strong = evaluatePasswordStrength('AlpineRidge#42');
    expect(strong.score).toBe(4);
    expect(strong.isAcceptable).toBe(true);
    expect(strong.label).toBe('Strong password');
  });

  it('validates phone numbers and 6-digit OTPs', () => {
    expect(validatePhone('+977 984-112-8890')).toBeNull();
    expect(validatePhone('123')).not.toBeNull();
    expect(validateOtpCode('482915')).toBeNull();
    expect(validateOtpCode('4829')).not.toBeNull();
  });
});
