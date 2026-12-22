import { getCurrentIdToken } from '@/core/platform/firebase';
import { safeStorage } from '@/core/platform/storage';
import type { ActiveTrek, PastTrekSummary } from '@/domain/entities';
import type { TrekSyncTarget } from '@/services/trek/syncedTrek.service';
import { apiRequest } from './apiClient';

/** Completed treks whose summary hasn't reached the server yet (closed with no signal). */
const PENDING_COMPLETIONS_KEY = 'rb.sync.pendingCompletions.v1';

async function loadPending(): Promise<PastTrekSummary[]> {
  return (await safeStorage.getJson<PastTrekSummary[]>(PENDING_COMPLETIONS_KEY)) ?? [];
}

async function postCompletion(summary: PastTrekSummary, idToken: string): Promise<boolean> {
  const res = await apiRequest<void>(`/v1/treks/${encodeURIComponent(summary.id)}/complete`, {
    method: 'POST',
    idToken,
    body: { summary },
  });
  // Only connection problems are worth retrying; a 4xx would fail the same way again.
  return res.ok || res.error.code !== 'NETWORK_UNAVAILABLE';
}

async function flushPending(idToken: string): Promise<void> {
  const pending = await loadPending();
  if (pending.length === 0) return;
  const left: PastTrekSummary[] = [];
  for (const summary of pending) {
    if (!(await postCompletion(summary, idToken))) left.push(summary);
  }
  await safeStorage.setJson(PENDING_COMPLETIONS_KEY, left);
}

/** Mirrors trek snapshots to the RescueBeacon API. Best-effort: failures never reach the UI. */
export const apiTrekSync: TrekSyncTarget = {
  async pushActive(trek: ActiveTrek) {
    const idToken = await getCurrentIdToken();
    if (!idToken) return;
    await flushPending(idToken);
    await apiRequest<void>('/v1/treks/active', { method: 'PUT', idToken, body: { trek } });
  },

  async pushCompleted(summary: PastTrekSummary) {
    const idToken = await getCurrentIdToken();
    const delivered = idToken ? await postCompletion(summary, idToken) : false;
    if (!delivered) {
      const pending = await loadPending();
      await safeStorage.setJson(PENDING_COMPLETIONS_KEY, [
        ...pending.filter((p) => p.id !== summary.id),
        summary,
      ]);
    }
  },
};

/** Published routes and base stations (`GET /v1/catalog`), or null when out of reach. */
export async function fetchTrekCatalog(): Promise<unknown> {
  const idToken = await getCurrentIdToken();
  if (!idToken) return null;
  const res = await apiRequest<unknown>('/v1/catalog', { idToken });
  return res.ok ? res.value : null;
}
