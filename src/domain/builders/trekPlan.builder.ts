import type {
  Checkpoint,
  DeclaredFitness,
  Group,
  GroupMember,
  Itinerary,
  Route,
} from '../entities/trek.entity';
import type { DraftPlannedStop, TrekDraft } from '../entities/trekPlan.entity';
import { MINUTES_PER_DAY } from '../formatters/trekTime.formatters';
import { getPlannableCheckpoints } from '../validators/trek.validators';

/**
 * Pure builders for Phase 2. Suggested ETAs use Naismith's rule (+ Langmuir descent
 * correction) on haversine distance × a trail-winding factor. This is the offline
 * baseline the Phase 3+ ML transit model will replace — same inputs, same output shape.
 */

export const PLAN_DEFAULTS = {
  /** Day 1 departure from the trailhead: 08:00 */
  departureMinutesOfDay: 8 * 60,
  /** Departure after an overnight stop: 07:30 */
  morningDepartureMinutesOfDay: 7 * 60 + 30,
  /** Straight-line → trail distance multiplier for Himalayan valley trails */
  trailWindingFactor: 1.35,
  /** Naismith: 12 min per km on the flat */
  minutesPerKm: 12,
  /** Naismith: +10 min per 100 m ascent */
  minutesPer100mAscent: 10,
  /** Langmuir-style: +3 min per 100 m descent */
  minutesPer100mDescent: 3,
  roundToMinutes: 15,
} as const;

/** "ETAs follow the slowest member" — multiplier applied to every segment. */
export const FITNESS_PACE_FACTOR: Record<DeclaredFitness, number> = {
  casual: 1.3,
  steady: 1,
  fast: 0.8,
};

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  a: Pick<Checkpoint, 'lat' | 'lng'>,
  b: Pick<Checkpoint, 'lat' | 'lng'>
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Estimated walking minutes between two checkpoints (≥ one rounding step). */
export function estimateSegmentMinutes(
  from: Pick<Checkpoint, 'lat' | 'lng' | 'elevationM'>,
  to: Pick<Checkpoint, 'lat' | 'lng' | 'elevationM'>,
  fitness: DeclaredFitness
): number {
  const trailKm = haversineKm(from, to) * PLAN_DEFAULTS.trailWindingFactor;
  const climb = to.elevationM - from.elevationM;
  const ascent = Math.max(0, climb);
  const descent = Math.max(0, -climb);

  const base =
    trailKm * PLAN_DEFAULTS.minutesPerKm +
    (ascent / 100) * PLAN_DEFAULTS.minutesPer100mAscent +
    (descent / 100) * PLAN_DEFAULTS.minutesPer100mDescent;

  const paced = base * FITNESS_PACE_FACTOR[fitness];
  return Math.max(PLAN_DEFAULTS.roundToMinutes, roundTo(paced, PLAN_DEFAULTS.roundToMinutes));
}

/**
 * Builds suggested plan rows for every checkpoint after the trailhead.
 * Overnight stops push the next departure to the following morning.
 * `overnightOverrides` lets the UI keep user-toggled overnight flags when re-suggesting.
 */
export function buildSuggestedPlan(
  route: Route,
  fitness: DeclaredFitness,
  overnightOverrides?: Readonly<Record<string, boolean>>
): DraftPlannedStop[] {
  const ordered = [...route.checkpoints].sort((a, b) => a.order - b.order);
  const trailhead = ordered[0];
  const plannable = getPlannableCheckpoints(route);
  if (!trailhead || plannable.length === 0) return [];

  const stops: DraftPlannedStop[] = [];
  let cursor: number = PLAN_DEFAULTS.departureMinutesOfDay;
  let previous: Checkpoint = trailhead;

  plannable.forEach((cp, index) => {
    const isFinal = index === plannable.length - 1;
    const arrival = cursor + estimateSegmentMinutes(previous, cp, fitness);
    const overnight = isFinal ? false : (overnightOverrides?.[cp.id] ?? cp.isOvernightStop);

    stops.push({ checkpointId: cp.id, etaOffsetMinutes: arrival, isOvernightStop: overnight });

    if (overnight) {
      const nextDay = Math.floor(arrival / MINUTES_PER_DAY) + 1;
      cursor = nextDay * MINUTES_PER_DAY + PLAN_DEFAULTS.morningDepartureMinutesOfDay;
    } else {
      cursor = arrival;
    }
    previous = cp;
  });

  return stops;
}

/** Adds `deltaMinutes` to one stop's ETA, clamped at 0. Returns a new array. */
export function shiftPlannedStop(
  stops: readonly DraftPlannedStop[],
  checkpointId: string,
  deltaMinutes: number
): DraftPlannedStop[] {
  return stops.map((s) =>
    s.checkpointId === checkpointId
      ? { ...s, etaOffsetMinutes: Math.max(0, s.etaOffsetMinutes + Math.round(deltaMinutes)) }
      : s
  );
}

/** Local midnight of the trek's first day. */
export function startOfLocalDay(date: Date): Date {
  const d = new Date(date.getTime());
  d.setHours(0, 0, 0, 0);
  return d;
}

export function etaOffsetToISO(dayOneMidnight: Date, offsetMinutes: number): string {
  return new Date(dayOneMidnight.getTime() + offsetMinutes * 60_000).toISOString();
}

/**
 * Leaving later than the planned day-1 departure (08:00) pushes every ETA back by the
 * same amount, rounded up to 5 min, so a 14:00 start isn't instantly "overdue".
 * Leaving early never pulls ETAs forward (0).
 */
export function computeDepartureShiftMinutes(
  startDate: Date,
  plannedDepartureMinutesOfDay: number = PLAN_DEFAULTS.departureMinutesOfDay
): number {
  const startMinutes = startDate.getHours() * 60 + startDate.getMinutes();
  const late = startMinutes - plannedDepartureMinutesOfDay;
  return late > 0 ? Math.ceil(late / 5) * 5 : 0;
}

export function buildGroupFromDraft(params: {
  draft: TrekDraft;
  groupId: string;
  leaderUserId: string;
}): Group {
  const { draft, groupId, leaderUserId } = params;
  const source = draft.isSolo ? draft.members.filter((m) => m.status === 'leader') : draft.members;

  const members: GroupMember[] = source.map((m) => ({
    id: m.id,
    name: m.name,
    hasApp: m.hasApp,
    ...(m.memberUserId ? { memberUserId: m.memberUserId } : {}),
    verifiedAtLastScan: m.status !== 'unverified',
    role: m.status === 'leader' ? 'leader' : 'member',
  }));

  return {
    id: groupId,
    leaderUserId,
    routeId: draft.routeId ?? '',
    members,
    groupSize: members.length,
    itineraryVersion: 1,
    status: 'active',
    escalationLevel: 'green',
    parentGroupId: null,
  };
}

/** Creates itinerary "Plan v1" — the version shown on Start a Trek 5. */
export function buildItineraryV1(params: {
  draft: TrekDraft;
  itineraryId: string;
  groupId: string;
  startDate: Date;
  /** See computeDepartureShiftMinutes; defaults to 0 (ETAs exactly as planned). */
  departureShiftMinutes?: number;
}): Itinerary {
  const { draft, itineraryId, groupId, startDate, departureShiftMinutes = 0 } = params;
  const dayOne = startOfLocalDay(startDate);
  return {
    id: itineraryId,
    groupId,
    version: 1,
    supersedesVersion: null,
    plannedCheckpoints: draft.plannedStops.map((s) => ({
      checkpointId: s.checkpointId,
      etaISO: etaOffsetToISO(dayOne, s.etaOffsetMinutes + departureShiftMinutes),
      isOvernightStop: s.isOvernightStop,
    })),
    declaredFitness: draft.declaredFitness,
    createdAt: startDate.toISOString(),
  };
}

/** Normalized 0..1 elevation profile for route-card sparklines. */
export function buildElevationProfile(route: Route): number[] {
  const elevations = [...route.checkpoints]
    .sort((a, b) => a.order - b.order)
    .map((cp) => cp.elevationM);
  if (elevations.length === 0) return [];
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  const span = max - min;
  return elevations.map((e) => (span === 0 ? 0.5 : (e - min) / span));
}
