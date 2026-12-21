import AsyncStorage from '@react-native-async-storage/async-storage';

const memoryFallback = new Map<string, string>();

/**
 * Fault-tolerant key-value storage wrapper.
 * Falls back to an in-memory map if AsyncStorage fails (e.g., quota/corrupt state),
 * guaranteeing storage faults never crash auth or onboarding flows.
 */
export const safeStorage = {
  async getString(key: string): Promise<string | null> {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ?? memoryFallback.get(key) ?? null;
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  },

  async setString(key: string, value: string): Promise<void> {
    memoryFallback.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Keep memory fallback intact without crashing caller
    }
  },

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  async setJson<T>(key: string, value: T): Promise<void> {
    try {
      await this.setString(key, JSON.stringify(value));
    } catch {
      // Non-serializable input ignored safely
    }
  },

  async remove(key: string): Promise<void> {
    memoryFallback.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // No-op fallback
    }
  },
};
