import type { AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import type { ActiveTrek, PastTrekSummary } from '@/domain/entities';
import type { ITrekRepository } from '@/domain/repositories/trek.repository';

/** Where trek changes are mirrored (the RescueBeacon API in Firebase mode). Must never throw. */
export interface TrekSyncTarget {
  pushActive(trek: ActiveTrek): Promise<void>;
  pushCompleted(summary: PastTrekSummary): Promise<void>;
}

/**
 * Wraps the on-phone trek repository: every change still saves locally first (offline-first),
 * then the latest full ActiveTrek snapshot is pushed to the server in the background. Because
 * each push carries the whole trek, a push that fails offline is repaired by the next one.
 */
export function withTrekSync(inner: ITrekRepository, sync: TrekSyncTarget): ITrekRepository {
  const mirror = <T extends ActiveTrek | null>(res: Result<T, AppError>): Result<T, AppError> => {
    if (res.ok && res.value) void sync.pushActive(res.value).catch(() => undefined);
    return res;
  };

  return {
    resolveBaseStation: (payloadOrCode) => inner.resolveBaseStation(payloadOrCode),
    getDemoBaseQrPayload: () => inner.getDemoBaseQrPayload(),
    listRoutesForStation: (stationId) => inner.listRoutesForStation(stationId),
    getRoute: (routeId) => inner.getRoute(routeId),
    getActiveTrek: (userId) => inner.getActiveTrek(userId),
    listPastTreks: (userId) => inner.listPastTreks(userId),

    startTrek: async (input) => mirror(await inner.startTrek(input)),
    endActiveTrek: async (userId, input) => {
      const res = await inner.endActiveTrek(userId, input);
      if (res.ok) void sync.pushCompleted(res.value).catch(() => undefined);
      return res;
    },
    recordCheckIn: async (userId, input) => mirror(await inner.recordCheckIn(userId, input)),
    sendStatusPing: async (userId, input) => mirror(await inner.sendStatusPing(userId, input)),
    raiseSos: async (userId, input) => mirror(await inner.raiseSos(userId, input)),
    cancelSos: async (userId) => mirror(await inner.cancelSos(userId)),
    flushOutbox: async (userId) => mirror(await inner.flushOutbox(userId)),
    addTrekMember: async (userId, name) => mirror(await inner.addTrekMember(userId, name)),
    passScannerRole: async (userId, memberId) =>
      mirror(await inner.passScannerRole(userId, memberId)),
  };
}
