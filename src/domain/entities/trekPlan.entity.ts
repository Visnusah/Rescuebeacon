import type { DeclaredFitness, Group, Itinerary, Route } from './trek.entity';
import type {
  TrekCheckIn,
  TrekReturnTrip,
  TrekSos,
  TrekSplit,
  TrekStatusPing,
} from './trekStatus.entity';

/**
 * Phase 2 — "Start a Trek" entities.
 * A BaseStation is the trailhead check-in desk whose master QR starts registration.
 */
export interface BaseStation {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  /** Printed master QR payload: `rb:base:<stationId>` */
  readonly qrCodePayload: string;
  /** Short human-typeable code printed under the QR (e.g. `SYB-01`) */
  readonly manualCode: string;
  readonly elevationM: number;
  readonly routeIds: readonly string[];
}

/** Membership state shown on Start a Trek 4 (Add Group). */
export type DraftMemberStatus = 'leader' | 'joined' | 'unverified';

export interface DraftGroupMember {
  readonly id: string;
  readonly name: string;
  readonly hasApp: boolean;
  readonly status: DraftMemberStatus;
  readonly memberUserId?: string;
}

/**
 * One editable plan row on Start a Trek 3 (Build Plan).
 * `etaOffsetMinutes` counts from 00:00 on trek day 1, so 690 = Day 1 · 11:30 AM
 * and 2,175 = Day 2 · 12:15 PM. A single integer keeps ordering checks trivial.
 */
export interface DraftPlannedStop {
  readonly checkpointId: string;
  readonly etaOffsetMinutes: number;
  readonly isOvernightStop: boolean;
}

export interface TrekDraft {
  readonly baseStationId: string | null;
  readonly routeId: string | null;
  readonly plannedStops: readonly DraftPlannedStop[];
  readonly declaredFitness: DeclaredFitness;
  readonly bufferNotes: string;
  readonly groupCode: string;
  readonly members: readonly DraftGroupMember[];
  readonly isSolo: boolean;
}

/** The trek a user is currently on (created by "Hold to start trek"). */
export interface ActiveTrek {
  readonly id: string;
  readonly userId: string;
  readonly baseStationId: string;
  /** Phase 5: code printed under the base master QR (e.g. `SYB-01`), typed to close the trek. */
  readonly baseStationCode: string | null;
  readonly route: Route;
  readonly group: Group;
  readonly itinerary: Itinerary;
  readonly groupCode: string;
  readonly bufferNotes: string;
  readonly emergencyContactName: string;
  readonly startedAt: string;
  /**
   * Minutes every planned ETA was pushed back because the group left later than the
   * planned 08:00 day-1 departure (0 when on time). Shown on the Active Trip screen.
   */
  readonly departureShiftMinutes: number;
  /** Phase 3 live-status records (oldest first). */
  readonly checkIns: readonly TrekCheckIn[];
  readonly statusPings: readonly TrekStatusPing[];
  readonly sos: TrekSos | null;
  /** Phase 4: non-null once the group turned back (heading to base). */
  readonly returnTrip: TrekReturnTrip | null;
  /** Phase 4: groups that split off at a checkpoint (oldest first). */
  readonly splits: readonly TrekSplit[];
  /** Phase 5: member whose phone scans checkpoints (null = the leader). */
  readonly scannerMemberId: string | null;
}

export type PastTrekStatus = 'closed' | 'returned_early';

export interface PastTrekSummary {
  readonly id: string;
  readonly routeId: string;
  readonly routeName: string;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly durationDays: number;
  readonly hikerCount: number;
  readonly status: PastTrekStatus;
  // Phase 5 completion stats (optional: older history entries predate them).
  readonly checkpointsScanned?: number;
  readonly checkpointsPlanned?: number;
  /** Hikers counted back at base; null = closed without a headcount. */
  readonly membersBack?: number | null;
  readonly allSafe?: boolean | null;
  readonly closedVia?: TrekClosedVia;
}

/** How a trek was closed: the base master QR (or its code) vs. the "End trek" fallback. */
export type TrekClosedVia = 'base_qr' | 'manual';

export const DECLARED_FITNESS_OPTIONS: readonly {
  id: DeclaredFitness;
  label: string;
}[] = [
  { id: 'casual', label: 'Casual' },
  { id: 'steady', label: 'Steady' },
  { id: 'fast', label: 'Fast' },
];

export function createEmptyTrekDraft(groupCode: string): TrekDraft {
  return {
    baseStationId: null,
    routeId: null,
    plannedStops: [],
    declaredFitness: 'steady',
    bufferNotes: '',
    groupCode,
    members: [],
    isSolo: false,
  };
}
