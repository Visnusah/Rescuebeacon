import { create } from 'zustand';
import { createAppError, type AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import {
  buildSuggestedPlan,
  shiftPlannedStop,
  toggleOvernightStop,
} from '@/domain/builders/trekPlan.builder';
import {
  createEmptyTrekDraft,
  type ActiveTrek,
  type BaseStation,
  type DeclaredFitness,
  type DraftGroupMember,
  type PastTrekSummary,
  type Route,
  type TrekClosedVia,
  type TrekDraft,
} from '@/domain/entities';
import { getTrekProgress } from '@/domain/status/trekStatus';
import { generateGroupCode, validateMemberName } from '@/domain/validators/trek.validators';
import type { CheckInInput } from '@/domain/repositories/trek.repository';
import { trekRepository } from '@/services/trek';

/** Names used by the "Simulate member joining" demo action (Expo Go has no second phone). */
const DEMO_JOINING_MEMBERS = ['Maya Rai', 'Pema Lama', 'Bikash Gurung', 'Sita Tamang'] as const;

function localId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

interface TrekStoreData {
  hydratedForUserId: string | null;
  isHydrating: boolean;
  isBusy: boolean;
  activeTrek: ActiveTrek | null;
  pastTreks: PastTrekSummary[];
  lastError: AppError | null;
  /** Start-a-Trek wizard state */
  draft: TrekDraft;
  draftStation: BaseStation | null;
  draftRoutes: Route[];
  /** Phase 3 demo controls (memory only, never persisted). */
  demo: TrekDemoControls;
  /** Phase 5: the trek just closed, shown by the Trek Complete screen (memory only). */
  completion: TrekCompletion | null;
}

export interface TrekCompletion {
  summary: PastTrekSummary;
  /** Kept so the Trek Complete screen can draw the route line after the trek is gone. */
  route: Route;
}

export interface CompleteTrekInput {
  membersBack: number | null;
  closedVia: TrekClosedVia;
}

export type RetryOutcome = 'sent' | 'offline' | 'nothing_queued';

export interface TrekDemoControls {
  /** Shifts the trek clock so Yellow/Orange can be reached in a few taps. */
  clockOffsetMinutes: number;
  /** Pretend there is no signal (queues check-ins, shows the offline banner). */
  forceOffline: boolean;
  /** Overrides the device battery % (e.g. 18 to show the low-battery path). */
  batteryPctOverride: number | null;
}

/** Everything the Scan Result sheet decides; clock + connectivity come from the context. */
export type CheckInRequest = Omit<CheckInInput, 'online' | 'at'>;

/** Context every live-status action needs: the (demo-shifted) clock and connectivity. */
export interface StatusActionContext {
  nowMs: number;
  online: boolean;
}

const DEFAULT_DEMO: TrekDemoControls = {
  clockOffsetMinutes: 0,
  forceOffline: false,
  batteryPctOverride: null,
};

interface TrekStoreState extends TrekStoreData {
  hydrate: (userId: string) => Promise<void>;
  reset: () => void;
  clearError: () => void;

  beginDraft: (leader: { userId: string; fullName: string }) => void;
  submitBaseQr: (payloadOrCode: string) => Promise<boolean>;
  getDemoBaseQrPayload: () => string;
  selectRoute: (routeId: string) => void;

  shiftStopEta: (checkpointId: string, deltaMinutes: number) => void;
  toggleOvernight: (checkpointId: string) => void;
  setFitness: (fitness: DeclaredFitness) => void;
  resuggestPlan: () => void;
  setBufferNotes: (notes: string) => void;

  addMemberWithoutApp: (name: string) => string | null;
  simulateMemberJoin: () => void;
  removeMember: (memberId: string) => void;
  setSolo: (isSolo: boolean) => void;

  startTrek: (params: { emergencyContactName: string }) => Promise<boolean>;
  /** Phase 5: close the trek (base QR or manual fallback) → Trek Complete. */
  completeTrek: (input: CompleteTrekInput, ctx: StatusActionContext) => Promise<boolean>;
  clearCompletion: () => void;

  /** Phase 3 live status */
  sendStatusPing: (ctx: StatusActionContext) => Promise<boolean>;
  raiseSos: (ctx: StatusActionContext, batteryPct: number | null) => Promise<boolean>;
  cancelSos: () => Promise<boolean>;
  /** Phase 4: send the check-in built on the Scan Result sheet. */
  submitCheckIn: (input: CheckInRequest, ctx: StatusActionContext) => Promise<boolean>;
  flushOutbox: () => Promise<void>;
  /** Activity "Retry now": delivers queued records when there is signal. */
  retryOutbox: (ctx: StatusActionContext) => Promise<RetryOutcome>;
  /** Phase 5 group actions; addTrekMember returns an error message or null. */
  addTrekMember: (name: string) => Promise<string | null>;
  passScannerRole: (memberId: string) => Promise<boolean>;

  /** Demo controls */
  advanceDemoClock: (minutes: number) => void;
  setDemoNow: (targetMs: number) => void;
  resetDemoClock: () => void;
  setDemoOffline: (forceOffline: boolean) => void;
  setDemoBatteryOverride: (pct: number | null) => void;
}

function createInitialData(): TrekStoreData {
  return {
    hydratedForUserId: null,
    isHydrating: false,
    isBusy: false,
    activeTrek: null,
    pastTreks: [],
    lastError: null,
    draft: createEmptyTrekDraft(generateGroupCode()),
    draftStation: null,
    draftRoutes: [],
    demo: DEFAULT_DEMO,
    completion: null,
  };
}

/** True while any check-in, OK ping or SOS is still waiting for signal. */
export function hasQueuedRecords(trek: ActiveTrek): boolean {
  return (
    trek.checkIns.some((c) => c.deliveryState === 'queued') ||
    trek.statusPings.some((p) => p.deliveryState === 'queued') ||
    trek.sos?.deliveryState === 'queued'
  );
}

/** Selector helper: the route currently chosen in the wizard. */
export function selectDraftRoute(state: Pick<TrekStoreData, 'draft' | 'draftRoutes'>): Route | null {
  return state.draftRoutes.find((r) => r.id === state.draft.routeId) ?? null;
}

export const useTrekStore = create<TrekStoreState>((set, get) => ({
  ...createInitialData(),

  hydrate: async (userId) => {
    if (get().isHydrating) return;
    set({ isHydrating: true });
    const [activeRes, pastRes] = await Promise.all([
      trekRepository.getActiveTrek(userId),
      trekRepository.listPastTreks(userId),
    ]);
    set({
      isHydrating: false,
      hydratedForUserId: userId,
      activeTrek: activeRes.ok ? activeRes.value : null,
      pastTreks: pastRes.ok ? pastRes.value : [],
      lastError: !activeRes.ok ? activeRes.error : !pastRes.ok ? pastRes.error : null,
    });
  },

  reset: () => set(createInitialData()),

  clearError: () => set({ lastError: null }),

  beginDraft: ({ userId, fullName }) => {
    const leader: DraftGroupMember = {
      id: localId('mbr'),
      name: fullName.trim() || 'You',
      hasApp: true,
      status: 'leader',
      memberUserId: userId,
    };
    set({
      draft: { ...createEmptyTrekDraft(generateGroupCode()), members: [leader] },
      draftStation: null,
      draftRoutes: [],
      lastError: null,
    });
  },

  getDemoBaseQrPayload: () => trekRepository.getDemoBaseQrPayload(),

  submitBaseQr: async (payloadOrCode) => {
    set({ isBusy: true, lastError: null });
    const stationRes = await trekRepository.resolveBaseStation(payloadOrCode);
    if (!stationRes.ok) {
      set({ isBusy: false, lastError: stationRes.error });
      return false;
    }
    const routesRes = await trekRepository.listRoutesForStation(stationRes.value.id);
    if (!routesRes.ok) {
      set({ isBusy: false, lastError: routesRes.error });
      return false;
    }
    const firstRoute = routesRes.value[0];
    if (!firstRoute) {
      set({
        isBusy: false,
        lastError: createAppError(
          'TREK_ROUTE_NOT_FOUND',
          'No routes are linked to this base station yet.'
        ),
      });
      return false;
    }

    set((state) => ({
      isBusy: false,
      draftStation: stationRes.value,
      draftRoutes: routesRes.value,
      draft: {
        ...state.draft,
        baseStationId: stationRes.value.id,
        routeId: firstRoute.id,
        plannedStops: buildSuggestedPlan(firstRoute, state.draft.declaredFitness),
      },
    }));
    return true;
  },

  selectRoute: (routeId) => {
    const state = get();
    const route = state.draftRoutes.find((r) => r.id === routeId);
    if (!route || state.draft.routeId === routeId) return;
    set({
      draft: {
        ...state.draft,
        routeId,
        plannedStops: buildSuggestedPlan(route, state.draft.declaredFitness),
      },
    });
  },

  shiftStopEta: (checkpointId, deltaMinutes) =>
    set((state) => ({
      draft: {
        ...state.draft,
        plannedStops: shiftPlannedStop(state.draft.plannedStops, checkpointId, deltaMinutes),
      },
    })),

  toggleOvernight: (checkpointId) =>
    set((state) => ({
      draft: {
        ...state.draft,
        plannedStops: toggleOvernightStop(state.draft.plannedStops, checkpointId),
      },
    })),

  setFitness: (fitness) => {
    set((state) => ({ draft: { ...state.draft, declaredFitness: fitness } }));
    get().resuggestPlan();
  },

  resuggestPlan: () => {
    const state = get();
    const route = selectDraftRoute(state);
    if (!route) return;
    const overrides: Record<string, boolean> = {};
    state.draft.plannedStops.forEach((s) => {
      overrides[s.checkpointId] = s.isOvernightStop;
    });
    set({
      draft: {
        ...state.draft,
        plannedStops: buildSuggestedPlan(
          route,
          state.draft.declaredFitness,
          overrides,
          Math.max(1, state.draft.members.length)
        ),
      },
    });
  },

  setBufferNotes: (notes) =>
    set((state) => ({ draft: { ...state.draft, bufferNotes: notes.slice(0, 400) } })),

  addMemberWithoutApp: (name) => {
    const { draft } = get();
    const error = validateMemberName(name, draft.members);
    if (error) return error;
    const member: DraftGroupMember = {
      id: localId('mbr'),
      name: name.trim().replace(/\s+/g, ' '),
      hasApp: false,
      status: 'unverified',
    };
    set({ draft: { ...draft, isSolo: false, members: [...draft.members, member] } });
    return null;
  },

  simulateMemberJoin: () => {
    const { draft } = get();
    const taken = new Set(draft.members.map((m) => m.name.toLowerCase()));
    const name = DEMO_JOINING_MEMBERS.find((n) => !taken.has(n.toLowerCase()));
    if (!name || validateMemberName(name, draft.members)) return;
    const member: DraftGroupMember = {
      id: localId('mbr'),
      name,
      hasApp: true,
      status: 'joined',
      memberUserId: localId('usr_demo'),
    };
    set({ draft: { ...draft, isSolo: false, members: [...draft.members, member] } });
  },

  removeMember: (memberId) =>
    set((state) => ({
      draft: {
        ...state.draft,
        members: state.draft.members.filter((m) => m.id !== memberId || m.status === 'leader'),
      },
    })),

  setSolo: (isSolo) =>
    set((state) => ({
      draft: {
        ...state.draft,
        isSolo,
        members: isSolo
          ? state.draft.members.filter((m) => m.status === 'leader')
          : state.draft.members,
      },
    })),

  startTrek: async ({ emergencyContactName }) => {
    const { hydratedForUserId, draft } = get();
    const leaderUserId = draft.members.find((m) => m.status === 'leader')?.memberUserId;
    const userId = hydratedForUserId ?? leaderUserId;
    if (!userId) {
      set({ lastError: createAppError('TREK_PLAN_INVALID', 'Sign in again to start a trek.') });
      return false;
    }

    set({ isBusy: true, lastError: null });
    const res = await trekRepository.startTrek({ userId, emergencyContactName, draft });
    if (!res.ok) {
      set({ isBusy: false, lastError: res.error });
      return false;
    }
    set({
      isBusy: false,
      activeTrek: res.value,
      draft: createEmptyTrekDraft(generateGroupCode()),
      draftStation: null,
      draftRoutes: [],
    });
    return true;
  },

  completeTrek: async ({ membersBack, closedVia }, { nowMs }) => {
    const { activeTrek } = get();
    if (!activeTrek) return false;
    set({ isBusy: true, lastError: null });
    const res = await trekRepository.endActiveTrek(activeTrek.userId, {
      at: new Date(nowMs),
      membersBack,
      closedVia,
    });
    if (!res.ok) {
      set({ isBusy: false, lastError: res.error });
      return false;
    }
    set((state) => ({
      isBusy: false,
      activeTrek: null,
      pastTreks: [res.value, ...state.pastTreks.filter((p) => p.id !== res.value.id)],
      demo: DEFAULT_DEMO,
      completion: { summary: res.value, route: activeTrek.route },
    }));
    return true;
  },

  clearCompletion: () => set({ completion: null }),

  sendStatusPing: ({ nowMs, online }) =>
    runActiveTrekUpdate((userId) =>
      trekRepository.sendStatusPing(userId, { online, at: new Date(nowMs) })
    ),

  raiseSos: ({ nowMs, online }, batteryPct) =>
    runActiveTrekUpdate((userId, trek) => {
      const progress = getTrekProgress(trek);
      const lastCheckIn = trek.checkIns[trek.checkIns.length - 1];
      return trekRepository.raiseSos(userId, {
        online,
        at: new Date(nowMs),
        fromCheckpointId: progress.lastCompleted?.checkpoint.id ?? null,
        toCheckpointId: progress.next?.checkpoint.id ?? null,
        // Last scanned headcount, capped to who is still in this group after a split.
        headcount: Math.min(lastCheckIn?.membersPresent ?? trek.group.groupSize, trek.group.groupSize),
        batteryPct,
      });
    }),

  cancelSos: () => runActiveTrekUpdate((userId) => trekRepository.cancelSos(userId)),

  submitCheckIn: (input, { nowMs, online }) =>
    runActiveTrekUpdate((userId) =>
      trekRepository.recordCheckIn(userId, { ...input, online, at: new Date(nowMs) })
    ),

  flushOutbox: async () => {
    const { activeTrek } = get();
    if (!activeTrek || !hasQueuedRecords(activeTrek)) return;
    const res = await trekRepository.flushOutbox(activeTrek.userId);
    if (res.ok && res.value) set({ activeTrek: res.value });
  },

  retryOutbox: async ({ online }) => {
    const { activeTrek } = get();
    if (!activeTrek || !hasQueuedRecords(activeTrek)) return 'nothing_queued';
    if (!online) return 'offline';
    await get().flushOutbox();
    const after = get().activeTrek;
    return after && hasQueuedRecords(after) ? 'offline' : 'sent';
  },

  addTrekMember: async (name) => {
    const ok = await runActiveTrekUpdate((userId) => trekRepository.addTrekMember(userId, name));
    if (ok) return null;
    const message = get().lastError?.message ?? 'Couldn’t add that hiker.';
    set({ lastError: null });
    return message;
  },

  passScannerRole: (memberId) =>
    runActiveTrekUpdate((userId) => trekRepository.passScannerRole(userId, memberId)),

  advanceDemoClock: (minutes) =>
    set((state) => ({
      demo: { ...state.demo, clockOffsetMinutes: state.demo.clockOffsetMinutes + minutes },
    })),

  setDemoNow: (targetMs) =>
    set((state) => ({
      demo: {
        ...state.demo,
        clockOffsetMinutes: Math.round((targetMs - Date.now()) / 60_000),
      },
    })),

  resetDemoClock: () => set((state) => ({ demo: { ...state.demo, clockOffsetMinutes: 0 } })),

  setDemoOffline: (forceOffline) => set((state) => ({ demo: { ...state.demo, forceOffline } })),

  setDemoBatteryOverride: (pct) =>
    set((state) => ({ demo: { ...state.demo, batteryPctOverride: pct } })),
}));

/** Shared busy/error handling for repository calls that return the updated active trek. */
async function runActiveTrekUpdate(
  call: (userId: string, trek: ActiveTrek) => Promise<Result<ActiveTrek, AppError>>
): Promise<boolean> {
  const { activeTrek } = useTrekStore.getState();
  if (!activeTrek) return false;
  useTrekStore.setState({ isBusy: true, lastError: null });
  const res = await call(activeTrek.userId, activeTrek);
  if (!res.ok) {
    useTrekStore.setState({ isBusy: false, lastError: res.error });
    return false;
  }
  useTrekStore.setState({ isBusy: false, activeTrek: res.value });
  return true;
}
