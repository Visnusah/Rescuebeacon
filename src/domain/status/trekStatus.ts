import {
  currentLeg,
  forecastCurrent,
  legWindow,
  OK_PING_HOLD_MINUTES,
  rateLeg,
  type CurrentLeg,
  type LegWindow,
  type Trip,
} from '../forecast/legForecast';
import type { Checkpoint, EscalationLevel } from '../entities/trek.entity';
import type { ActiveTrek } from '../entities/trekPlan.entity';
import type {
  EscalationLadderStep,
  EscalationReason,
  TrekCheckIn,
  TrekStatusPing,
} from '../entities/trekStatus.entity';
import { checkpointLetter } from '../formatters/trekTime.formatters';
import { getPlannableCheckpoints } from '../validators/trek.validators';

/**
 * Phase 3 — the on-device escalation engine (pure, clock injected).
 * The server runs the same ladder; the phone computes it locally so the status
 * screen stays truthful offline. The times come from the walking-time forecast:
 *
 *   green  — until the time nine groups in ten would have arrived
 *   yellow — later than that; the log may still be on its way, so nobody is alerted yet
 *   orange — still nothing when the forecast says silence is worrying: a coordinator checks
 *   red    — SOS raised by the hiker
 */
export const ESCALATION_RULES = {
  /** An "I'm OK" ping holds the group at yellow for this long. */
  okPingHoldMinutes: OK_PING_HOLD_MINUTES,
  /** At or below this battery %, the app shows a battery warning. */
  lowBatteryPct: 20,
} as const;

const MINUTE_MS = 60_000;

export interface TrekStop {
  readonly checkpoint: Checkpoint;
  /** "CP A", "CP B", … */
  readonly label: string;
  readonly etaISO: string;
  readonly etaMs: number;
  readonly isOvernightStop: boolean;
  readonly checkIn: TrekCheckIn | null;
}

export interface TrekProgress {
  /** Base / trailhead checkpoint (order 0), if the route defines one. */
  readonly base: Checkpoint | null;
  readonly stops: readonly TrekStop[];
  readonly lastCompleted: TrekStop | null;
  readonly next: TrekStop | null;
  readonly completedCount: number;
  /** True after a turn-back: `next` is the base station. */
  readonly returning: boolean;
  /** When the current segment began: last check-in, else trek start. */
  readonly segmentStartMs: number;
}

export interface SegmentDescription {
  /** "Base" | "CP A" … */
  readonly fromLabel: string;
  /** "CP B" … or null after the last checkpoint. */
  readonly toLabel: string | null;
  readonly fromName: string;
  readonly toName: string | null;
}

export interface TrekStatusSnapshot {
  readonly level: EscalationLevel;
  readonly reason: EscalationReason;
  readonly progress: TrekProgress;
  /** Clock times for the current leg; null after the last checkpoint. */
  readonly window: LegWindow | null;
  /** Whole minutes until the expected arrival, or null once that has passed. */
  readonly minutesUntilExpected: number | null;
  /** Whole minutes until the group counts as late, or null once it is. */
  readonly minutesUntilLate: number | null;
  /** Whole minutes past the latest expected arrival (0 when not late). */
  readonly overdueMinutes: number;
  /** 0..1 — how full the status ring is drawn. */
  readonly ringFraction: number;
  readonly segment: SegmentDescription;
  /** Rough trail distance left to the next stop (no GPS: walking time so far). */
  readonly estimatedKmLeft: number | null;
  readonly latestOkPing: TrekStatusPing | null;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function toMs(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/** Ordered stops with their planned ETA and (latest) check-in. */
export function getTrekProgress(trek: ActiveTrek): TrekProgress {
  const plannable = getPlannableCheckpoints(trek.route);
  const etaById = new Map(trek.itinerary.plannedCheckpoints.map((p) => [p.checkpointId, p]));
  const checkInById = new Map<string, TrekCheckIn>();
  for (const c of trek.checkIns) checkInById.set(c.checkpointId, c);

  const stops: TrekStop[] = [];
  for (const cp of plannable) {
    const planned = etaById.get(cp.id);
    if (!planned) continue;
    stops.push({
      checkpoint: cp,
      label: `CP ${checkpointLetter(stops.length)}`,
      etaISO: planned.etaISO,
      etaMs: toMs(planned.etaISO),
      isOvernightStop: planned.isOvernightStop,
      checkIn: checkInById.get(cp.id) ?? null,
    });
  }

  let lastIndex = -1;
  stops.forEach((s, i) => {
    if (s.checkIn) lastIndex = i;
  });

  const lastCompleted = lastIndex >= 0 ? stops[lastIndex] : null;
  const base = trek.route.checkpoints.find((c) => c.order === 0) ?? null;
  const completedCount = stops.filter((s) => s.checkIn).length;

  // Phase 4 turn-back: the next target is the base, timed by the return-trip ETA.
  if (trek.returnTrip && base) {
    const etaMs = toMs(trek.returnTrip.etaISO);
    return {
      base,
      stops,
      lastCompleted,
      next: {
        checkpoint: base,
        label: 'Base',
        etaISO: trek.returnTrip.etaISO,
        etaMs,
        isOvernightStop: false,
        checkIn: null,
      },
      completedCount,
      returning: true,
      segmentStartMs: toMs(trek.returnTrip.departedAt),
    };
  }

  return {
    base,
    stops,
    lastCompleted,
    next: stops[lastIndex + 1] ?? null,
    completedCount,
    returning: false,
    segmentStartMs: lastCompleted?.checkIn
      ? toMs(lastCompleted.checkIn.timestamp)
      : toMs(trek.startedAt),
  };
}

/** Human labels for the segment between two checkpoint ids (null from = base). */
export function describeSegment(
  progress: TrekProgress,
  fromCheckpointId: string | null,
  toCheckpointId: string | null
): SegmentDescription {
  const from = fromCheckpointId
    ? progress.stops.find((s) => s.checkpoint.id === fromCheckpointId)
    : null;
  const to = toCheckpointId ? progress.stops.find((s) => s.checkpoint.id === toCheckpointId) : null;
  const toIsBase = !!toCheckpointId && toCheckpointId === progress.base?.id;
  return {
    fromLabel: from?.label ?? 'Base',
    fromName: from?.checkpoint.name ?? progress.base?.name ?? 'Base station',
    toLabel: to?.label ?? (toIsBase ? 'Base' : null),
    toName: to?.checkpoint.name ?? (toIsBase ? (progress.base?.name ?? 'Base station') : null),
  };
}

/** "Between CP A & CP B", "Between Base & CP A", "Past CP C". */
export function formatSegmentLabel(segment: SegmentDescription): string {
  return segment.toLabel
    ? `Between ${segment.fromLabel} & ${segment.toLabel}`
    : `Past ${segment.fromLabel}`;
}

function latestPing(pings: readonly TrekStatusPing[]): TrekStatusPing | null {
  let latest: TrekStatusPing | null = null;
  for (const p of pings) {
    if (!latest || toMs(p.timestamp) > toMs(latest.timestamp)) latest = p;
  }
  return latest;
}

/** The same facts in the shape the forecast works with. */
export function toTrip(trek: ActiveTrek, progress: TrekProgress = getTrekProgress(trek)): Trip | null {
  const { base, stops } = progress;
  if (!base) return null;
  return {
    startedMs: toMs(trek.startedAt),
    route: [...trek.route.checkpoints].sort((a, b) => a.order - b.order),
    totalDistanceKm: trek.route.totalDistanceKm,
    base,
    stops: stops.map((s) => ({
      lat: s.checkpoint.lat,
      lng: s.checkpoint.lng,
      elevationM: s.checkpoint.elevationM,
      overnight: s.isOvernightStop,
      checkedInMs: s.checkIn ? toMs(s.checkIn.timestamp) : null,
      plannedMs: s.etaMs,
      online: s.checkpoint.hasInternet ?? null,
    })),
    fitness: trek.itinerary.declaredFitness,
    groupSize: trek.group.groupSize,
    back: trek.returnTrip
      ? { departedMs: toMs(trek.returnTrip.departedAt), plannedMs: toMs(trek.returnTrip.etaISO) }
      : null,
  };
}

function kmLeft(leg: CurrentLeg, elapsedFraction: number): number {
  const km = leg.legs.reduce((n, l) => n + l.km, 0);
  return Math.round(km * (1 - elapsedFraction) * 10) / 10;
}

/** Core rule set. Pure: pass `nowMs` (the demo clock offset is applied by the caller). */
export function computeTrekStatus(trek: ActiveTrek, nowMs: number): TrekStatusSnapshot {
  const progress = getTrekProgress(trek);
  const okPing = latestPing(trek.statusPings);
  const idle = {
    progress,
    latestOkPing: okPing,
    window: null,
    minutesUntilExpected: null,
    minutesUntilLate: null,
    overdueMinutes: 0,
    ringFraction: 1,
    estimatedKmLeft: null,
  };

  if (trek.sos) {
    return {
      ...idle,
      segment: describeSegment(progress, trek.sos.fromCheckpointId, trek.sos.toCheckpointId),
      level: 'red',
      reason: 'manual_sos',
    };
  }

  const segment = describeSegment(
    progress,
    progress.lastCompleted?.checkpoint.id ?? null,
    progress.next?.checkpoint.id ?? null
  );
  const trip = toTrip(trek, progress);
  const leg = trip ? currentLeg(trip) : null;
  if (!trip || !leg) {
    return { ...idle, segment, level: 'green', reason: 'all_checkpoints_done' };
  }

  const window = legWindow(forecastCurrent(trip, leg), leg.departureMs, leg.plannedMs);
  const { level, reason, lateMinutes } = rateLeg(window, nowMs, okPing ? toMs(okPing.timestamp) : null);
  const walked = clamp01((nowMs - window.departureMs) / Math.max(MINUTE_MS, window.expectedMs - window.departureMs));
  const untilCheck = clamp01((nowMs - window.latestMs) / Math.max(MINUTE_MS, window.checkAtMs - window.latestMs));
  const until = (ms: number) => (nowMs <= ms ? Math.ceil((ms - nowMs) / MINUTE_MS) : null);

  return {
    progress,
    segment,
    latestOkPing: okPing,
    level,
    reason,
    window,
    minutesUntilExpected: until(window.expectedMs),
    minutesUntilLate: until(window.latestMs),
    overdueMinutes: lateMinutes,
    ringFraction: level === 'green' ? walked : level === 'yellow' ? untilCheck : 1,
    estimatedKmLeft: kmLeft(leg, walked),
  };
}

/** Status Detail screen copy — the same ladder the coordinators follow. */
export const ESCALATION_LADDER: readonly EscalationLadderStep[] = [
  {
    level: 'green',
    label: 'On schedule',
    meaning: 'Your group is within its expected arrival time.',
    whatToDo: 'Scan at the next checkpoint when everyone arrives.',
  },
  {
    level: 'yellow',
    label: 'Late · In transit',
    meaning:
      'Nine groups in ten would have arrived by now. Nobody is alerted yet: your last log may simply still be on its way.',
    whatToDo:
      'Keep moving safely and scan when you arrive. If you will be much later, send an “I’m OK” status.',
  },
  {
    level: 'orange',
    label: 'Verifying',
    meaning:
      'Late enough that a delayed log is no longer the likely reason. A coordinator starts verifying your group.',
    whatToDo:
      'Tap “I’m OK — send status” if everyone is fine, then scan at the next checkpoint as soon as you can.',
  },
  {
    level: 'red',
    label: 'SOS Active',
    meaning:
      'An SOS was raised. Your last known segment is shared as a search zone with the base station and your emergency contact.',
    whatToDo:
      'Stay where you are if it is safe. Contact local emergency services directly if you can.',
  },
];
