import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export interface BiometricAvailability {
  available: boolean;
  label: string;
}

export interface BiometricPromptResult {
  success: boolean;
  cancelled: boolean;
  reason?: string;
}

/**
 * Safe Face ID / Touch ID adapter for Expo Go and standalone builds.
 * Degrades cleanly if biometrics are unavailable or not enrolled on the test device.
 */
export const safeBiometrics = {
  async getAvailability(): Promise<BiometricAvailability> {
    if (Platform.OS === 'web') {
      return { available: false, label: 'Face ID' };
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
      const label = Platform.OS === 'ios' ? (hasFace ? 'Face ID' : 'Touch ID') : 'Biometrics';
      return { available: hasHardware && isEnrolled, label };
    } catch {
      return { available: false, label: 'Face ID' };
    }
  },

  async authenticate(promptMessage: string): Promise<BiometricPromptResult> {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Cancel',
        fallbackLabel: 'Use password',
        disableDeviceFallback: false,
      });

      if (result.success) {
        return { success: true, cancelled: false };
      }

      const cancelled =
        result.error === 'user_cancel' ||
        result.error === 'system_cancel' ||
        result.error === 'app_cancel';

      return {
        success: false,
        cancelled,
        reason: result.error,
      };
    } catch (e) {
      return {
        success: false,
        cancelled: false,
        reason: e instanceof Error ? e.message : 'Biometric authentication unavailable',
      };
    }
  },
};
