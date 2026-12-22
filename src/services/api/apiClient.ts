import { APP_CONFIG } from '@/core/config/env';
import { createAppError, type AppError } from '@/core/errors/AppError';
import { getDevServerHostUri } from '@/core/platform/devServer';
import { err, ok, type Result } from '@/core/result/Result';
import { mapApiError, networkError } from './apiErrors';
import { resolveApiBaseUrl } from './apiUrl';

export function getApiBaseUrl(): string | null {
  return resolveApiBaseUrl({
    explicit: APP_CONFIG.api.baseUrl,
    hostUri: getDevServerHostUri(),
    port: APP_CONFIG.api.devPort,
  });
}

export interface ApiRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  /** Firebase ID token — every /v1 route requires it. */
  readonly idToken: string;
}

/**
 * JSON request to the RescueBeacon API. Never throws: network failures, timeouts and error
 * responses all come back as `Result` errors (NETWORK_UNAVAILABLE lets callers fall back offline).
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions
): Promise<Result<T, AppError>> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return err(
      createAppError(
        'NETWORK_UNAVAILABLE',
        'The server address isn’t set. Add EXPO_PUBLIC_API_URL to apps/mobile/.env.local.'
      )
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), APP_CONFIG.api.timeoutMs);
  try {
    const hasBody = options.body !== undefined;
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${options.idToken}`,
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 204) return ok(undefined as T);
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) return err(mapApiError(response.status, json));
    return ok(json as T);
  } catch (cause) {
    return err(networkError(cause));
  } finally {
    clearTimeout(timer);
  }
}
