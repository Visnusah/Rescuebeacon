import { createAppError, type AppError } from '@/core/errors/AppError';
import { safeStorage } from '@/core/platform/storage';
import { err, ok, type Result } from '@/core/result/Result';
import {
  buildGroupFromDraft,
  buildItineraryV1,
  computeDepartureShiftMinutes,
} from '@/domain/builders/trekPlan.builder';
import type {
  ActiveTrek,
  BaseStation,
  DeliveryState,
  GroupMember,
  PastTrekSummary,
  Route,
  TrekCheckIn,
  TrekSos,
  TrekStatusPing,
} from '@/domain/entities';
import type {
  CheckInInput,
  DeliveryInput,
  EndTrekInput,
  ITrekRepository,
  RaiseSosInput,
  StartTrekInput,
} from '@/domain/repositories/trek.repository';
import {
  assessHeadcount,
  estimateReturnEtaMs,
  reviseItineraryEta,
  validateSplit,
} from '@/domain/status/checkpointScan';
import { buildPastTrekSummary } from '@/domain/status/trekCompletion';
import { getScannerMemberId, validateScannerHandoff } from '@/domain/status/trekGroup';
import { getTrekProgress } from '@/domain/status/trekStatus';
import {
  normalizeStationCode,
  parseRescueBeaconQr,
  validateStationCode,
  validateMemberName,
  validateTrekDraft,
} from '@/domain/validators/trek.validators';
import {
  createSeedPastTreks,
  DEMO_DEFAULT_BASE_PAYLOAD,
  DEMO_SEEDED_USER_ID,
} from './demoTrek.seed';
import type { TrekCatalog, TrekCatalogSource } from './trekCatalog';

const STORAGE_KEYS = {
  active: (userId: string) => `rb.demo.trek.active.v1.${userId}`,
  history: (userId: string) => `rb.demo.trek.history.v1.${userId}`,
} as const;

function baseStationCodeFor(catalog: TrekCatalog, stationId: string): string | null {
  return catalog.stations.find((s) => s.id === stationId)?.manualCode ?? null;
}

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

/**
 * Phase 2 builds stored treks without the Phase 3 status fields — default them so an
 * in-progress demo trek survives the app update instead of being discarded.
 */
function normalizeActiveTrek(trek: ActiveTrek, catalog: TrekCatalog): ActiveTrek {
  const raw = trek as Partial<ActiveTrek> & ActiveTrek;
  return {
    ...raw,
    departureShiftMinutes:
      typeof raw.departureShiftMinutes === 'number' ? raw.departureShiftMinutes : 0,
    statusPings: Array.isArray(raw.statusPings) ? raw.statusPings : [],
    sos:
      raw.sos && typeof raw.sos === 'object'
        ? {
            ...raw.sos,
            // Phase 3/4 SOS records predate the payload fields.
            headcount: typeof raw.sos.headcount === 'number' ? raw.sos.headcount : raw.group.groupSize,
            batteryPct: typeof raw.sos.batteryPct === 'number' ? raw.sos.batteryPct : null,
          }
        : null,
    scannerMemberId: typeof raw.scannerMemberId === 'string' ? raw.scannerMemberId : null,
    baseStationCode:
      typeof raw.baseStationCode === 'string'
        ? raw.baseStationCode
        : baseStationCodeFor(catalog, raw.baseStationId),
    returnTrip: raw.returnTrip && typeof raw.returnTrip === 'object' ? raw.returnTrip : null,
    splits: Array.isArray(raw.splits) ? raw.splits : [],
    // Phase 3 demo check-ins predate direction/headcount fields.
    checkIns: (Array.isArray(raw.checkIns) ? raw.checkIns : []).map((c) => ({
      ...c,
      membersDeclared: typeof c.membersDeclared === 'number' ? c.membersDeclared : c.membersPresent,
      allPresent: typeof c.allPresent === 'boolean' ? c.allPresent : true,
      direction: c.direction ?? 'continue',
      batteryPct: typeof c.batteryPct === 'number' ? c.batteryPct : null,
      itineraryVersion: typeof c.itineraryVersion === 'number' ? c.itineraryVersion : 1,
    })),
  };
}

function deliveryStateFor(online: boolean): DeliveryState {
  return online ? 'delivered' : 'queued';
}

function isPastTrek(value: unknown): value is PastTrekSummary {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<PastTrekSummary>;
  return typeof v.id === 'string' && typeof v.routeName === 'string' && typeof v.startedAt === 'string';
}

/**
 * Local, persistent, offline-first trek repository for Expo Go demos.
 * Routes & base stations come from the catalog; active trek + history live in safeStorage.
 */
export class DemoTrekService implements ITrekRepository {
  constructor(private readonly catalog: TrekCatalogSource) {}

  getDemoBaseQrPayload(): string {
    const { stations } = this.catalog.current();
    const seeded = stations.some((s) => s.qrCodePayload === DEMO_DEFAULT_BASE_PAYLOAD);
    return seeded ? DEMO_DEFAULT_BASE_PAYLOAD : (stations[0]?.qrCodePayload ?? DEMO_DEFAULT_BASE_PAYLOAD);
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
      const { stations } = await this.catalog.load();
      const station = stations.find((s) => s.id === parsed.stationId);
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
    const { stations } = await this.catalog.load();
    const station = stations.find((s) => s.manualCode === code);
    return station
      ? ok(station)
      : err(
          createAppError('TREK_STATION_NOT_FOUND', `No base station uses code ${code}.`, {
            field: 'stationCode',
          })
        );
  }

  async listRoutesForStation(stationId: string): Promise<Result<Route[], AppError>> {
    const { routes, stations } = await this.catalog.load();
    const station = stations.find((s) => s.id === stationId);
    if (!station) {
      return err(createAppError('TREK_STATION_NOT_FOUND', 'This base station is not registered yet.'));
    }
    return ok(routes.filter((r) => station.routeIds.includes(r.id)));
  }

  async getRoute(routeId: string): Promise<Result<Route, AppError>> {
    const { routes } = await this.catalog.load();
    const route = routes.find((r) => r.id === routeId);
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
      return ok(normalizeActiveTrek(stored, this.catalog.current()));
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
    const departureShiftMinutes = computeDepartureShiftMinutes(startDate);
    const itinerary = buildItineraryV1({
      draft,
      itineraryId: createId('itn'),
      groupId,
      startDate,
      departureShiftMinutes,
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
      departureShiftMinutes,
      checkIns: [],
      statusPings: [],
      sos: null,
      returnTrip: null,
      splits: [],
      scannerMemberId: null,
      baseStationCode: baseStationCodeFor(this.catalog.current(), draft.baseStationId),
    };

    try {
      await safeStorage.setJson(STORAGE_KEYS.active(userId), trek);
      return ok(trek);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to save your trek on this device.', { cause }));
    }
  }

  async endActiveTrek(
    userId: string,
    input: EndTrekInput = {}
  ): Promise<Result<PastTrekSummary, AppError>> {
    const activeRes = await this.getActiveTrek(userId);
    if (!activeRes.ok) return activeRes;
    const trek = activeRes.value;
    if (!trek) {
      return err(createAppError('TREK_NOT_ACTIVE', 'There is no active trek to end.'));
    }

    const summary = buildPastTrekSummary(trek, {
      endedAt: input.at ?? new Date(),
      membersBack: input.membersBack ?? null,
      closedVia: input.closedVia ?? 'manual',
    });

    try {
      const historyRes = await this.listPastTreks(userId);
      const history = historyRes.ok ? historyRes.value.filter((p) => p.id !== summary.id) : [];
      await safeStorage.setJson(STORAGE_KEYS.history(userId), [summary, ...history]);
      await safeStorage.remove(STORAGE_KEYS.active(userId));
      return ok(summary);
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to close the trek on this device.', { cause }));
    }
  }

  // ── Phase 3: live status ────────────────────────────────────────────────

  /** Load → transform → persist the active trek. */
  private async updateActiveTrek(
    userId: string,
    mutate: (trek: ActiveTrek) => Result<ActiveTrek, AppError>
  ): Promise<Result<ActiveTrek, AppError>> {
    const activeRes = await this.getActiveTrek(userId);
    if (!activeRes.ok) return activeRes;
    if (!activeRes.value) {
      return err(createAppError('TREK_NOT_ACTIVE', 'There is no active trek.'));
    }
    const next = mutate(activeRes.value);
    if (!next.ok) return next;
    try {
      await safeStorage.setJson(STORAGE_KEYS.active(userId), next.value);
      return next;
    } catch (cause) {
      return err(createAppError('STORAGE_ERROR', 'Unable to save on this device.', { cause }));
    }
  }

  async recordCheckIn(userId: string, input: CheckInInput): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => {
      const invalid = (message: string) => err(createAppError('TREK_CHECKIN_INVALID', message));
      const at = input.at ?? new Date();
      const atMs = at.getTime();
      const direction = input.direction ?? 'continue';

      const stop = getTrekProgress(trek).stops.find((s) => s.checkpoint.id === input.checkpointId);
      if (!stop) return invalid('That checkpoint is not on your plan.');
      if (stop.checkIn) return invalid(`${stop.label} is already checked in.`);
      if (trek.returnTrip) return invalid('Your group is turning back. Scan the base station QR.');

      const declared = trek.group.groupSize;
      const headcount = assessHeadcount(Math.round(input.membersPresent), declared);
      if (!headcount.canSend) return invalid(headcount.hint);

      // Optional plan v2.
      let itinerary = trek.itinerary;
      if (input.etaRevision) {
        const revision = reviseItineraryEta({
          itinerary,
          checkpointId: input.etaRevision.checkpointId,
          deltaMinutes: input.etaRevision.deltaMinutes,
          nowMs: atMs,
          revisionId: createId('itn'),
        });
        if (!revision.ok) return invalid(revision.message);
        itinerary = revision.itinerary;
      }

      // Optional split: Group 2 turns back without this phone.
      let group = {
        ...trek.group,
        itineraryVersion: itinerary.version,
        members: trek.group.members.map((m) =>
          headcount.allPresent ? { ...m, verifiedAtLastScan: true } : m
        ),
      };
      let splits = trek.splits;
      if (direction === 'split') {
        const ids = input.splitMemberIds ?? [];
        const scanner = getScannerMemberId(trek);
        const splitError = validateSplit(trek.group.members, ids, scanner);
        if (splitError) return invalid(splitError);
        const leaving = group.members.filter((m) => ids.includes(m.id));
        const staying = group.members.filter((m) => !ids.includes(m.id));
        group = { ...group, members: staying, groupSize: staying.length };
        splits = [
          ...splits,
          {
            id: createId('split'),
            childGroupId: createId('grp'),
            atCheckpointId: input.checkpointId,
            createdAt: at.toISOString(),
            memberIds: leaving.map((m) => m.id),
            memberNames: leaving.map((m) => m.name),
            hasScannerPhone: leaving.some((m) => m.hasApp),
          },
        ];
      }

      const checkIn: TrekCheckIn = {
        id: createId('ci'),
        checkpointId: input.checkpointId,
        timestamp: at.toISOString(),
        membersPresent: Math.round(input.membersPresent),
        membersDeclared: declared,
        allPresent: headcount.allPresent,
        direction,
        batteryPct: input.batteryPct ?? null,
        itineraryVersion: itinerary.version,
        deliveryState: deliveryStateFor(input.online),
      };

      const returnTrip =
        direction === 'turn_back'
          ? {
              fromCheckpointId: input.checkpointId,
              departedAt: at.toISOString(),
              etaISO: new Date(estimateReturnEtaMs(trek, input.checkpointId, atMs)).toISOString(),
            }
          : trek.returnTrip;

      return ok({
        ...trek,
        itinerary,
        group,
        splits,
        returnTrip,
        checkIns: [...trek.checkIns, checkIn],
      });
    });
  }

  async sendStatusPing(userId: string, input: DeliveryInput): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => {
      const ping: TrekStatusPing = {
        id: createId('ping'),
        timestamp: (input.at ?? new Date()).toISOString(),
        deliveryState: deliveryStateFor(input.online),
      };
      return ok({ ...trek, statusPings: [...trek.statusPings, ping] });
    });
  }

  async raiseSos(userId: string, input: RaiseSosInput): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => {
      if (trek.sos) return ok(trek); // idempotent: a second press never creates a second SOS
      const sos: TrekSos = {
        id: createId('sos'),
        triggeredAt: (input.at ?? new Date()).toISOString(),
        fromCheckpointId: input.fromCheckpointId,
        toCheckpointId: input.toCheckpointId,
        headcount: Math.max(0, Math.round(input.headcount)),
        batteryPct: input.batteryPct ?? null,
        deliveryState: deliveryStateFor(input.online),
      };
      return ok({ ...trek, sos });
    });
  }

  async cancelSos(userId: string): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => ok({ ...trek, sos: null }));
  }

  async flushOutbox(userId: string): Promise<Result<ActiveTrek | null, AppError>> {
    const activeRes = await this.getActiveTrek(userId);
    if (!activeRes.ok || !activeRes.value) return activeRes;
    const trek = activeRes.value;
    const hasQueued =
      trek.checkIns.some((c) => c.deliveryState === 'queued') ||
      trek.statusPings.some((p) => p.deliveryState === 'queued') ||
      trek.sos?.deliveryState === 'queued';
    if (!hasQueued) return ok(trek);

    return this.updateActiveTrek(userId, (t) =>
      ok({
      ...t,
      checkIns: t.checkIns.map((c) =>
        c.deliveryState === 'queued' ? { ...c, deliveryState: 'delivered' } : c
      ),
      statusPings: t.statusPings.map((p) =>
        p.deliveryState === 'queued' ? { ...p, deliveryState: 'delivered' } : p
      ),
      sos: t.sos?.deliveryState === 'queued' ? { ...t.sos, deliveryState: 'delivered' } : t.sos,
      })
    );
  }

  // ── Phase 5: group ──────────────────────────────────────────────────────

  async addTrekMember(userId: string, name: string): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => {
      const issue = validateMemberName(name, trek.group.members);
      if (issue) return err(createAppError('TREK_GROUP_INVALID', issue));
      const member: GroupMember = {
        id: createId('mbr'),
        name: name.trim().replace(/\s+/g, ' '),
        hasApp: false,
        verifiedAtLastScan: false,
        role: 'member',
      };
      const members = [...trek.group.members, member];
      return ok({ ...trek, group: { ...trek.group, members, groupSize: members.length } });
    });
  }

  async passScannerRole(userId: string, memberId: string): Promise<Result<ActiveTrek, AppError>> {
    return this.updateActiveTrek(userId, (trek) => {
      const issue = validateScannerHandoff(trek.group.members, getScannerMemberId(trek), memberId);
      if (issue) return err(createAppError('TREK_GROUP_INVALID', issue));
      return ok({ ...trek, scannerMemberId: memberId });
    });
  }
}
