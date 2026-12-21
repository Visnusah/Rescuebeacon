import { createAppError, type AppError } from '@/core/errors/AppError';
import { safeStorage } from '@/core/platform/storage';
import { err, ok, type Result } from '@/core/result/Result';
import { buildGroupFromDraft, buildItineraryV1 } from '@/domain/builders/trekPlan.builder';
import type { ActiveTrek, BaseStation, PastTrekSummary, Route } from '@/domain/entities';
import type { ITrekRepository, StartTrekInput } from '@/domain/repositories/trek.repository';
import {
  normalizeStationCode,
  parseRescueBeaconQr,
  validateStationCode,
  validateTrekDraft,
} from '@/domain/validators/trek.validators';
import {
  createSeedPastTreks,
  DEMO_BASE_STATIONS,
  DEMO_DEFAULT_BASE_PAYLOAD,
  DEMO_ROUTES,
  DEMO_SEEDED_USER_ID,
} from './demoTrek.seed';

const STORAGE_KEYS = {
  active: (userId: string) => `rb.demo.trek.active.v1.${userId}`,
  history: (userId: string) => `rb.demo.trek.history.v1.${userId}`,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/** Defensive shape check so a corrupted storage blob never crashes the Trip tab. */
function isActiveTrek(value: unknown): value is ActiveTrek {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ActiveTrek>;
  return (
    typeof v.id === 'string' &&
    typeof v.startedAt === 'string' &&
    !!v.route &&
    Array.isArray(v.route.checkpoints) &&
    !!v.group &&
    Array.isArray(v.group.members) &&
    !!v.itinerary &&
    Array.isArray(v.itinerary.plannedCheckpoints)
  );
}

function isPastTrek(value: unknown): value is PastTrekSummary {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<PastTrekSummary>;
  return typeof v.id === 'string' && typeof v.routeName === 'string' && typeof v.startedAt === 'string';
}

/**
 * Local, persistent, offline-first trek repository for Expo Go demos.
 * Routes & base stations are static seed data; active trek + history live in safeStorage.
 */
class DemoTrekService implements ITrekRepository {
  getDemoBaseQrPayload(): string {
    return DEMO_DEFAULT_BASE_PAYLOAD;
  }

  async resolveBaseStation(payloadOrCode: string): Promise<Result<BaseStation, AppError>> {
    const raw = (payloadOrCode ?? '').trim();
    const parsed = parseRescueBeaconQr(raw);

    if (parsed) {
      if (parsed.kind !== 'base') {
        return err(
          createAppError(
            'TREK_QR_INVALID',
            parsed.kind === 'checkpoint'
              ? 'That’s a trail checkpoint QR. Scan the master QR at the base station desk.'
              : 'That’s a group join code. Scan the master QR at the base station desk.'
          )
        );
      }
      const station = DEMO_BASE_STATIONS.find((s) => s.id === parsed.stationId);
      return station
        ? ok(station)
        : err(createAppError('TREK_STATION_NOT_FOUND', 'This base station is not registered yet.'));
    }

    // Not a QR payload → treat as manually typed station code.
    const codeError = validateStationCode(raw);
    if (codeError) {
      return err(
        createAppError(
          raw.includes(':') ? 'TREK_QR_INVALID' : 'VALIDATION_ERROR',
          raw.includes(':') ? 'This QR isn’t a RescueBeacon base code.' : codeError,
          { field: 'stationCode' }
        )
      );
    }
    const code = normalizeStationCode(raw);
    const station = DEMO_BASE_STATIONS.find((s) => s.manualCode === code);
    return station
      ? ok(station)
      : err(
          createAppError('TREK_STATION_NOT_FOUND', `No base station uses code ${code}.`, {
            field: 'stationCode',
          })
        );
  }

  async listRoutesForStation(stationId: string): Promise<Result<Route[], AppError>> {
    const station = DEMO_BASE_STATIONS.find((s) => s.id === stationId);
    if (!station) {
      return err(createAppError('TREK_STATION_NOT_FOUND', 'This base station is not registered yet.'));
    }
    return ok(DEMO_ROUTES.filter((r) => station.routeIds.includes(r.id)));
  }

  async getRoute(routeId: string): Promise<Result<Route, AppError>> {
    const route = DEMO_ROUTES.find((r) => r.id === routeId);
    return route
      ? ok(route)
      : err(createAppError('TREK_ROUTE_NOT_FOUND', 'That route is no longer available.'));
  }

  async getActiveTrek(userId: string): Promise<Result<ActiveTrek | null, AppError>> {
    try {
      const stored = await safeStorage.getJson<unknown>(STORAGE_KEYS.active(userId));
      if (stored === null) return ok(null);
      if (!isActiveTrek(stored)) {
        await safeStorage.remove(STORAGE_KEYS.active(userId));
        return ok(null);
      }
      return ok(stored);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to load your active trek.', { cause }));
    }
  }

  async listPastTreks(userId: string): Promise<Result<PastTrekSummary[], AppError>> {
    try {
      const key = STORAGE_KEYS.history(userId);
      const stored = await safeStorage.getJson<unknown>(key);
      if (stored === null) {
        const seeded = userId === DEMO_SEEDED_USER_ID ? createSeedPastTreks() : [];
        await safeStorage.setJson(key, seeded);
        return ok(seeded);
      }
      return ok(Array.isArray(stored) ? stored.filter(isPastTrek) : []);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to load past treks.', { cause }));
    }
  }

  async startTrek(input: StartTrekInput): Promise<Result<ActiveTrek, AppError>> {
    const { userId, draft, emergencyContactName } = input;

    const existing = await this.getActiveTrek(userId);
    if (existing.ok && existing.value) {
      return err(
        createAppError('TREK_ALREADY_ACTIVE', 'You already have an active trek. End it before starting another.')
      );
    }

    const routeRes = draft.routeId ? await this.getRoute(draft.routeId) : null;
    const route = routeRes?.ok ? routeRes.value : null;
    const issues = validateTrekDraft(draft, route);
    if (issues.length > 0 || !route || !draft.baseStationId) {
      return err(
        createAppError('TREK_PLAN_INVALID', issues[0]?.message ?? 'Trek plan is incomplete.')
      );
    }

    const startDate = input.startDate ?? new Date();
    const groupId = createId('grp');
    const group = buildGroupFromDraft({ draft, groupId, leaderUserId: userId });
    const itinerary = buildItineraryV1({
      draft,
      itineraryId: createId('itn'),
      groupId,
      startDate,
    });

    const trek: ActiveTrek = {
      id: createId('trk'),
      userId,
      baseStationId: draft.baseStationId,
      route,
      group,
      itinerary,
      groupCode: draft.groupCode,
      bufferNotes: draft.bufferNotes.trim(),
      emergencyContactName: emergencyContactName.trim() || 'Not set',
      startedAt: startDate.toISOString(),
    };

    try {
      await safeStorage.setJson(STORAGE_KEYS.active(userId), trek);
      return ok(trek);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to save your trek on this device.', { cause }));
    }
  }

  async endActiveTrek(userId: string): Promise<Result<PastTrekSummary, AppError>> {
    const activeRes = await this.getActiveTrek(userId);
    if (!activeRes.ok) return activeRes;
    const trek = activeRes.value;
    if (!trek) {
      return err(createAppError('TREK_NOT_ACTIVE', 'There is no active trek to end.'));
    }

    const now = new Date();
    const planned = trek.itinerary.plannedCheckpoints;
    const lastEta = planned[planned.length - 1]?.etaISO;
    const elapsedMs = Math.max(0, now.getTime() - new Date(trek.startedAt).getTime());
    const summary: PastTrekSummary = {
      id: trek.id,
      routeId: trek.route.id,
      routeName: trek.route.name,
      startedAt: trek.startedAt,
      endedAt: now.toISOString(),
      durationDays: Math.max(1, Math.ceil(elapsedMs / DAY_MS)),
      hikerCount: trek.group.groupSize,
      status: lastEta && now.getTime() < new Date(lastEta).getTime() ? 'returned_early' : 'closed',
    };

    const historyRes = await this.listPastTreks(userId);
    const history = historyRes.ok ? historyRes.value : [];
    await safeStorage.setJson(STORAGE_KEYS.history(userId), [summary, ...history]);
    await safeStorage.remove(STORAGE_KEYS.active(userId));
    return ok(summary);
  }
}

export const demoTrekService: ITrekRepository = new DemoTrekService();
