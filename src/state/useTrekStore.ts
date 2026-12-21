import { create } from 'zustand';
import { createAppError, type AppError } from '@/core/errors/AppError';
import { buildSuggestedPlan, shiftPlannedStop } from '@/domain/builders/trekPlan.builder';
import {
  createEmptyTrekDraft,
  type ActiveTrek,
  type BaseStation,
  type DeclaredFitness,
  type DraftGroupMember,
  type PastTrekSummary,
  type Route,
  type TrekDraft,
} from '@/domain/entities';
import { generateGroupCode, validateMemberName } from '@/domain/validators/trek.validators';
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
}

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
  endActiveTrek: () => Promise<boolean>;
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
  };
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
        plannedStops: state.draft.plannedStops.map((s) =>
          s.checkpointId === checkpointId ? { ...s, isOvernightStop: !s.isOvernightStop } : s
        ),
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
        plannedStops: buildSuggestedPlan(route, state.draft.declaredFitness, overrides),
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

  endActiveTrek: async () => {
    const { activeTrek } = get();
    if (!activeTrek) return false;
    set({ isBusy: true, lastError: null });
    const res = await trekRepository.endActiveTrek(activeTrek.userId);
    if (!res.ok) {
      set({ isBusy: false, lastError: res.error });
      return false;
    }
    set((state) => ({
      isBusy: false,
      activeTrek: null,
      pastTreks: [res.value, ...state.pastTreks.filter((p) => p.id !== res.value.id)],
    }));
    return true;
  },
}));
