import { haversineKm, PLAN_DEFAULTS } from '../builders/trekPlan.builder';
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
 * screen stays truthful offline.
 *
 *   green  — at or before ETA + grace
 *   yellow — late, but a delayed log can look like a late group, so nobody is alerted yet
 *   orange — well past ETA (or late on low battery): a coordinator verifies the group
 *   red    — SOS raised by the hiker
 */
export const ESCALATION_RULES = {
  /** ETA + 10 min still reads "On schedule". */
  greenGraceMinutes: 10,
  /** Overdue by this many minutes → Verifying (orange). */
  orangeAfterOverdueMinutes: 30,
  /** An "I'm OK" ping holds the group at yellow for this long. */
  okPingHoldMinutes: 30,
  /** At or below this battery %, a late group escalates straight to orange. */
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
  /** Whole minutes until the next ETA (≥ 0), or null when no next stop / overdue. */
  readonly minutesUntilEta: number | null;
  /** Whole minutes past the next ETA (0 when not late). */
  readonly overdueMinutes: number;
  /** 0..1 — how full the status ring is drawn. */
  readonly ringFraction: number;
  readonly segment: SegmentDescription;
  /** Rough trail distance left to the next stop (no GPS: time-based estimate). */
  readonly estimatedKmLeft: number | null;
  readonly latestOkPing: TrekStatusPing | null;
}

export interface DeviceSignals {
  /** 0..100, or null when unknown (Simulator / web). */
  readonly batteryPct: number | null;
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

function estimateKmLeft(progress: TrekProgress, elapsedFraction: number): number | null {
  const next = progress.next;
  if (!next) return null;
  const from = progress.lastCompleted?.checkpoint ?? progress.base;
  if (!from) return null;
  const segmentKm = haversineKm(from, next.checkpoint) * PLAN_DEFAULTS.trailWindingFactor;
  return Math.round(segmentKm * (1 - clamp01(elapsedFraction)) * 10) / 10;
}

/** Core rule set. Pure: pass `nowMs` (the demo clock offset is applied by the caller). */
export function computeTrekStatus(
  trek: ActiveTrek,
  nowMs: number,
  signals: DeviceSignals = { batteryPct: null }
): TrekStatusSnapshot {
  const progress = getTrekProgress(trek);
  const next = progress.next;
  const okPing = latestPing(trek.statusPings);
  const segment = describeSegment(
    progress,
    progress.lastCompleted?.checkpoint.id ?? null,
    next?.checkpoint.id ?? null
  );
  const common = { progress, segment, latestOkPing: okPing };

  if (trek.sos) {
    return {
      ...common,
      segment: describeSegment(progress, trek.sos.fromCheckpointId, trek.sos.toCheckpointId),
      level: 'red',
      reason: 'manual_sos',
      minutesUntilEta: null,
      overdueMinutes: 0,
      ringFraction: 1,
      estimatedKmLeft: null,
    };
  }

  if (!next) {
    return {
      ...common,
      level: 'green',
      reason: 'all_checkpoints_done',
      minutesUntilEta: null,
      overdueMinutes: 0,
      ringFraction: 1,
      estimatedKmLeft: null,
    };
  }

  const msToEta = next.etaMs - nowMs;
  const segmentSpan = Math.max(MINUTE_MS, next.etaMs - progress.segmentStartMs);
  const elapsedFraction = clamp01((nowMs - progress.segmentStartMs) / segmentSpan);
  const kmLeft = estimateKmLeft(progress, elapsedFraction);

  if (msToEta >= 0) {
    return {
      ...common,
      level: 'green',
      reason: 'on_schedule',
      minutesUntilEta: Math.ceil(msToEta / MINUTE_MS),
      overdueMinutes: 0,
      ringFraction: elapsedFraction,
      estimatedKmLeft: kmLeft,
    };
  }

  const overdue = Math.floor(-msToEta / MINUTE_MS);
  const late = { ...common, minutesUntilEta: null, overdueMinutes: overdue, estimatedKmLeft: kmLeft };

  if (overdue <= ESCALATION_RULES.greenGraceMinutes) {
    return { ...late, level: 'green', reason: 'on_schedule', ringFraction: 1 };
  }

  const yellowFraction = clamp01(overdue / ESCALATION_RULES.orangeAfterOverdueMinutes);

  const okPingMs = okPing ? toMs(okPing.timestamp) : null;
  const okPingHolds =
    okPingMs !== null &&
    okPingMs >= next.etaMs &&
    nowMs - okPingMs <= ESCALATION_RULES.okPingHoldMinutes * MINUTE_MS;
  if (okPingHolds) {
    return { ...late, level: 'yellow', reason: 'ok_ping_received', ringFraction: yellowFraction };
  }

  if (overdue >= ESCALATION_RULES.orangeAfterOverdueMinutes) {
    return { ...late, level: 'orange', reason: 'late_transit', ringFraction: 1 };
  }

  const lowBattery =
    signals.batteryPct !== null && signals.batteryPct <= ESCALATION_RULES.lowBatteryPct;
  if (lowBattery) {
    return { ...late, level: 'orange', reason: 'low_battery_silence', ringFraction: 1 };
  }

  return { ...late, level: 'yellow', reason: 'late_transit', ringFraction: yellowFraction };
}

/** Status Detail screen copy — the same ladder the coordinators follow. */
export const ESCALATION_LADDER: readonly EscalationLadderStep[] = [
  {
    level: 'green',
    label: 'On schedule',
    meaning: 'Your group is within the planned ETA window.',
    whatToDo: 'Scan at the next checkpoint when everyone arrives.',
  },
  {
    level: 'yellow',
    label: 'Late · In transit',
    meaning: `You are more than ${ESCALATION_RULES.greenGraceMinutes} min past the next ETA. Nobody is alerted yet: your last log may simply still be on its way.`,
    whatToDo:
      'Keep moving safely and scan when you arrive. If you will be much later, send an “I’m OK” status.',
  },
  {
    level: 'orange',
    label: 'Verifying',
    meaning: `More than ${ESCALATION_RULES.orangeAfterOverdueMinutes} min late (or late on low battery). A coordinator starts verifying your group.`,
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
