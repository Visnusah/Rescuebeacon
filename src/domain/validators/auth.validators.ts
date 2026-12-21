export interface PasswordStrength {
  /** Score from 0 (empty) to 4 (strong) */
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly label: 'Empty' | 'Too short' | 'Fair' | 'Good' | 'Strong password';
  readonly length: number;
  readonly isAcceptable: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Please enter your full name.';
  if (trimmed.length < 2) return 'Name must be at least 2 characters.';
  return null;
}

export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return 'Please enter your email address.';
  if (!EMAIL_REGEX.test(normalized)) return 'Enter a valid email address.';
  return null;
}

export function validatePhone(phone: string, label = 'Phone number'): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return `Please enter ${label.toLowerCase()}.`;
  if (digits.length < 7 || digits.length > 15) {
    return `${label} should be 7–15 digits.`;
  }
  return null;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const length = password.length;
  if (length === 0) {
    return { score: 0, label: 'Empty', length, isAcceptable: false };
  }
  if (length < 6) {
    return { score: 1, label: 'Too short', length, isAcceptable: false };
  }

  let points = 1;
  if (length >= 8) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) points += 1;
  if (length >= 12 && points < 4) points += 1;

  const clamped = Math.min(4, points) as 1 | 2 | 3 | 4;

  const labelMap: Record<1 | 2 | 3 | 4, PasswordStrength['label']> = {
    1: 'Too short',
    2: 'Fair',
    3: 'Good',
    4: 'Strong password',
  };

  return {
    score: clamped,
    label: labelMap[clamped],
    length,
    isAcceptable: length >= 8,
  };
}

export function validateOtpCode(code: string, expectedLength = 6): string | null {
  const cleaned = code.replace(/\D/g, '');
  if (cleaned.length !== expectedLength) {
    return `Enter all ${expectedLength} digits.`;
  }
  return null;
}
