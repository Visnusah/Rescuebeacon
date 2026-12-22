import Constants from 'expo-constants';

/**
 * `host:port` of the Metro server the app was loaded from (e.g. `192.168.1.68:8081`), or null in
 * a production build. Lets the dev app find the local API on the same Mac without hardcoding IPs.
 */
export function getDevServerHostUri(): string | null {
  try {
    return Constants.expoConfig?.hostUri ?? null;
  } catch {
    return null;
  }
}
