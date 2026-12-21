/**
 * Central typed runtime configuration for the mobile client.
 * Switching AUTH_MODE to 'firebase' later requires only wiring the Firebase adapter
 * in src/services/auth/index.ts.
 */
export const APP_CONFIG = {
  appName: 'RescueBeacon',
  tagline: 'Every checkpoint, a lifeline.',
  authMode: 'demo' as 'demo' | 'firebase',
  otp: {
    codeLength: 6,
    resendCooldownSeconds: 42,
    expiryMinutes: 10,
    maxAttempts: 5,
    demoFallbackCode: '482915',
  },
  splash: {
    minDisplayMs: 1650,
  },
  policyVersion: '2026.1',
} as const;
