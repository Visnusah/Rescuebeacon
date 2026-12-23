/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  toMobile10,
  validateEmail,
  validateFullName,
  validateMobile10,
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

  it('reduces mobile numbers to 10 digits', () => {
    for (const same of [
      '9841128890',
      ' 984-112-8890 ',
      '+977 984-112-8890',
      '9779841128890',
      '00977 9841128890',
      '09841128890',
    ]) {
      expect(toMobile10(same)).toBe('9841128890');
      expect(validateMobile10(same)).toBeNull();
    }
    // +65 plus 8 digits is 10 digits in total, but not a 10-digit number.
    for (const bad of ['984112889', '98411288901', '+65 9123 4567', '+91 9812345678', '0012345678']) {
      expect(toMobile10(bad)).toBeNull();
      expect(validateMobile10(bad)).toBe('Mobile number should be 10 digits.');
    }
    expect(validateMobile10('  ')).toBe('Please enter mobile number.');
  });
});
