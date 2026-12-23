import type {
  Checkpoint,
  DeclaredFitness,
  Group,
  GroupMember,
  Itinerary,
  Route,
} from '../entities/trek.entity';
import type { DraftPlannedStop, TrekDraft } from '../entities/trekPlan.entity';
import { forecastLeg, toLeg, windingFactor } from '../forecast/legForecast';
import { MINUTES_PER_DAY } from '../formatters/trekTime.formatters';
import { getPlannableCheckpoints } from '../validators/trek.validators';

/** Pure builders for Phase 2. Suggested ETAs come from the walking-time forecast. */

export const PLAN_DEFAULTS = {
  /** Day 1 departure from the trailhead: 08:00 */
  departureMinutesOfDay: 8 * 60,
  /** Departure after an overnight stop: 07:30 */
  morningDepartureMinutesOfDay: 7 * 60 + 30,
  roundToMinutes: 15,
} as const;

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * When a group leaves a stop it reached at `arrival`: at once, or at the next 07:30 after a night.
 * The same rule as `legDepartureMs`, in plan minutes.
 */
function departureAfter(arrival: number, overnight: boolean): number {
  if (!overnight) return arrival;
  const midnight = Math.floor(arrival / MINUTES_PER_DAY) * MINUTES_PER_DAY;
  const morning = midnight + PLAN_DEFAULTS.morningDepartureMinutesOfDay;
  return morning > arrival ? morning : morning + MINUTES_PER_DAY;
}

/**
 * Builds suggested plan rows for every checkpoint after the trailhead.
 * Overnight stops push the next departure to the following morning.
 * `overnightOverrides` lets the UI keep user-toggled overnight flags when re-suggesting.
 */
export function buildSuggestedPlan(
  route: Route,
  fitness: DeclaredFitness,
  overnightOverrides?: Readonly<Record<string, boolean>>,
  groupSize = 1
): DraftPlannedStop[] {
  const ordered = [...route.checkpoints].sort((a, b) => a.order - b.order);
  const trailhead = ordered[0];
  const plannable = getPlannableCheckpoints(route);
  if (!trailhead || plannable.length === 0) return [];

  const step = PLAN_DEFAULTS.roundToMinutes;
  const winding = windingFactor(route.totalDistanceKm, ordered);
  const stops: DraftPlannedStop[] = [];
  let cursor: number = PLAN_DEFAULTS.departureMinutesOfDay;
  let previous: Checkpoint = trailhead;

  plannable.forEach((cp, index) => {
    const isFinal = index === plannable.length - 1;
    const { expected } = forecastLeg({ leg: toLeg(previous, cp, winding), fitness, groupSize });
    const arrival = cursor + Math.max(step, roundTo(expected, step));
    const overnight = isFinal ? false : (overnightOverrides?.[cp.id] ?? cp.isOvernightStop);

    stops.push({ checkpointId: cp.id, etaOffsetMinutes: arrival, isOvernightStop: overnight });
    cursor = departureAfter(arrival, overnight);
    previous = cp;
  });

  return stops;
}

export interface ArrivalRange {
  /** Same clock as `etaOffsetMinutes`. One group in ten arrives before `from`, one after `to`. */
  readonly from: number;
  readonly to: number;
  /** The planned ETA is earlier than nine groups in ten manage. */
  readonly tooFast: boolean;
  /** The planned ETA falls between 18:00 and 05:00. */
  readonly afterDark: boolean;
}

/** The arrival times to expect at each planned stop, given when the plan leaves the one before. */
export function arrivalRanges(
  route: Route,
  stops: readonly DraftPlannedStop[],
  fitness: DeclaredFitness,
  groupSize = 1
): Record<string, ArrivalRange> {
  const ordered = [...route.checkpoints].sort((a, b) => a.order - b.order);
  const winding = windingFactor(route.totalDistanceKm, ordered);
  const out: Record<string, ArrivalRange> = {};
  let previous = ordered[0];
  let departure: number = PLAN_DEFAULTS.departureMinutesOfDay;
  for (const cp of getPlannableCheckpoints(route)) {
    const stop = stops.find((s) => s.checkpointId === cp.id);
    if (!stop || !previous) continue;
    const f = forecastLeg({ leg: toLeg(previous, cp, winding), fitness, groupSize });
    // A plan slower than the forecast is believed, exactly as during the trek (legWindow).
    const shift = Math.max(0, stop.etaOffsetMinutes - (departure + f.expected));
    const timeOfDay = stop.etaOffsetMinutes % MINUTES_PER_DAY;
    out[cp.id] = {
      from: Math.round(departure + f.earliest + shift),
      to: Math.round(departure + f.latest + shift),
      tooFast: stop.etaOffsetMinutes < departure + f.earliest,
      afterDark: timeOfDay >= 18 * 60 || timeOfDay < 5 * 60,
    };
    departure = departureAfter(stop.etaOffsetMinutes, stop.isOvernightStop);
    previous = cp;
  }
  return out;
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

/**
 * Every stop keeps the time it had since the departure before it, so times the leader edited by
 * hand are not lost. A night absorbs a change: the group still leaves at 07:30.
 */
function replan(
  stops: readonly DraftPlannedStop[],
  departure: number,
  toggledId: string | null
): DraftPlannedStop[] {
  let before: number = PLAN_DEFAULTS.departureMinutesOfDay;
  let after = departure;
  return stops.map((s) => {
    const etaOffsetMinutes = s.etaOffsetMinutes + (after - before);
    const isOvernightStop = s.checkpointId === toggledId ? !s.isOvernightStop : s.isOvernightStop;
    before = departureAfter(s.etaOffsetMinutes, s.isOvernightStop);
    after = departureAfter(etaOffsetMinutes, isOvernightStop);
    return { ...s, etaOffsetMinutes, isOvernightStop };
  });
}

/** Adds or removes a night at one stop and moves the stops after it to match. */
export function toggleOvernightStop(
  stops: readonly DraftPlannedStop[],
  checkpointId: string
): DraftPlannedStop[] {
  return replan(stops, PLAN_DEFAULTS.departureMinutesOfDay, checkpointId);
}

/** The plan when the group sets off `minutes` late: the first day moves, later days do not. */
export function shiftDeparture(
  stops: readonly DraftPlannedStop[],
  minutes: number
): DraftPlannedStop[] {
  return replan(stops, PLAN_DEFAULTS.departureMinutesOfDay + minutes, null);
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
 * How late the group leaves, compared with the planned day-1 departure (08:00), rounded up to
 * 5 min, so a 14:00 start isn't instantly "overdue" (see `shiftDeparture`).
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
    plannedCheckpoints: shiftDeparture(draft.plannedStops, departureShiftMinutes).map((s) => ({
      checkpointId: s.checkpointId,
      etaISO: etaOffsetToISO(dayOne, s.etaOffsetMinutes),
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
