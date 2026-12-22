/**
 * Pure: where the RescueBeacon API lives.
 * 1. An explicit EXPO_PUBLIC_API_URL wins (deployed server, or a fixed LAN address).
 * 2. In development, reuse the Metro host IP (the Mac running `bun run start`) with the API port.
 * 3. Otherwise (tunnel URLs, production without a URL) → null: the app reports "server not set".
 */
export function resolveApiBaseUrl(params: {
  readonly explicit: string;
  readonly hostUri: string | null | undefined;
  readonly port: number;
}): string | null {
  const explicit = params.explicit.trim().replace(/\/+$/, '');
  if (explicit) return explicit;

  const host = (params.hostUri ?? '').trim().split('/')[0]?.split(':')[0] ?? '';
  // `expo start --tunnel` hosts can't forward the API port.
  if (!host || host.endsWith('.exp.direct')) return null;
  return `http://${host}:${params.port}`;
}
