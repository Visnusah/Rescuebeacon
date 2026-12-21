import * as Battery from 'expo-battery';

/**
 * Safe battery wrapper (expo-battery, Expo Go compatible).
 * The iOS Simulator and web report -1 → we return null ("unknown"), never a fake number.
 */
function toPct(level: number): number | null {
  if (!Number.isFinite(level) || level < 0) return null;
  return Math.round(Math.min(1, level) * 100);
}

export const safeBattery = {
  async getLevelPct(): Promise<number | null> {
    try {
      return toPct(await Battery.getBatteryLevelAsync());
    } catch {
      return null;
    }
  },

  /** Returns an unsubscribe function; never throws. */
  subscribe(listener: (pct: number | null) => void): () => void {
    try {
      const sub = Battery.addBatteryLevelListener((event) => listener(toPct(event.batteryLevel)));
      return () => sub.remove();
    } catch {
      return () => {};
    }
  },
};
