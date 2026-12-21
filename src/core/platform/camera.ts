import { Camera } from 'expo-camera';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * - granted:      live scanning allowed
 * - undetermined: never asked, or the OS still lets us ask again
 * - denied:       blocked — user must enable it in Settings
 * - unavailable:  no camera (Simulator / web) or the native module failed
 */
export type CameraAccess = 'granted' | 'undetermined' | 'denied' | 'unavailable';

function toAccess(res: { granted: boolean; canAskAgain: boolean }): CameraAccess {
  if (res.granted) return 'granted';
  return res.canAskAgain ? 'undetermined' : 'denied';
}

export interface CameraSupport {
  readonly supported: boolean;
  /** Human-readable reason when unsupported (shown above the demo-scan fallback) */
  readonly reason: string | null;
}

/**
 * Safe camera capability wrapper.
 * The iOS Simulator & web have no usable camera — screens fall back to the demo QR scan.
 * Never throws: native permission failures resolve to 'unavailable'.
 */
export const safeCamera = {
  getSupport(): CameraSupport {
    if (Platform.OS === 'web') {
      return { supported: false, reason: 'Camera scanning isn’t available on web.' };
    }
    if (!Device.isDevice) {
      return { supported: false, reason: 'Simulators have no camera — use the demo QR scan.' };
    }
    return { supported: true, reason: null };
  },

  async getAccess(): Promise<CameraAccess> {
    if (!safeCamera.getSupport().supported) return 'unavailable';
    try {
      return toAccess(await Camera.getCameraPermissionsAsync());
    } catch {
      return 'unavailable';
    }
  },

  async requestAccess(): Promise<CameraAccess> {
    if (!safeCamera.getSupport().supported) return 'unavailable';
    try {
      const res = await Camera.requestCameraPermissionsAsync();
      // A refusal right after prompting is a denial for this session's UI.
      return res.granted ? 'granted' : 'denied';
    } catch {
      return 'unavailable';
    }
  },
};
