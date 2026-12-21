import * as Network from 'expo-network';
import type { NetworkState } from 'expo-network';

/**
 * Safe connectivity wrapper (expo-network, Expo Go compatible).
 * "Unknown" is treated as online so a flaky probe never shows a false offline banner;
 * only an explicit `isConnected === false` / `isInternetReachable === false` is offline.
 */
function isOnline(state: Pick<NetworkState, 'isConnected' | 'isInternetReachable'>): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

export const safeNetwork = {
  async getIsOnline(): Promise<boolean> {
    try {
      return isOnline(await Network.getNetworkStateAsync());
    } catch {
      return true;
    }
  },

  /** Returns an unsubscribe function; never throws. */
  subscribe(listener: (online: boolean) => void): () => void {
    try {
      const sub = Network.addNetworkStateListener((event) => listener(isOnline(event)));
      return () => sub.remove();
    } catch {
      return () => {};
    }
  },
};
