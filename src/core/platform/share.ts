import { Share } from 'react-native';

/**
 * Safe wrapper around the system share sheet (React Native core, Expo Go compatible).
 * Returns true when the user shared, false when they dismissed or it failed. Never throws.
 */
export const safeShare = {
  async text(message: string, title?: string): Promise<boolean> {
    try {
      const result = await Share.share({ message, title });
      return result.action === Share.sharedAction;
    } catch {
      return false;
    }
  },
};
