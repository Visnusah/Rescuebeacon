import type { Checkpoint, GroupMember, Itinerary } from '../entities/trek.entity';
import type { ActiveTrek } from '../entities/trekPlan.entity';
import type { CheckInDirection } from '../entities/trekStatus.entity';
import { forecastLeg, legDepartureMs, TREK_UTC_OFFSET, toLeg, windingFactor } from '../forecast/legForecast';
import { parseRescueBeaconQr } from '../validators/trek.validators';
import { getTrekProgress, type TrekStop } from './trekStatus';

/**
 * Phase 4 — checkpoint QR scanning (pure).
 * Resolves a scanned payload / typed code against the active trek, validates the
 * headcount + split, and builds the plan-v2 revision and the "What will be shared" list.
 */

const MINUTE_MS = 60_000;
const MANUAL_CODE_PATTERN = /^[A-Z]{3}-\d{2}$/;

/**
 * The short code printed under every checkpoint QR for manual entry:
 * first three letters of the name + 2-digit order — "Lama Hotel" #1 → "LAM-01".
 */
export function checkpointManualCode(cp: Pick<Checkpoint, 'name' | 'order'>): string {
  const letters = cp.name.toUpperCase().replace(/[^A-Z]/g, '').padEnd(3, 'X').slice(0, 3);
  return `${letters}-${String(Math.max(0, cp.order)).padStart(2, '0')}`;
}

export function normalizeCheckpointCode(input: string): string {
  return (input ?? '').trim().toUpperCase().replace(/\s+/g, '').replace(/_/g, '-');
}

export type CheckpointScanResolution =
  /** The checkpoint the group is expected at next. */
  | { readonly kind: 'expected'; readonly stop: TrekStop }
  /** A later planned checkpoint — accepted, earlier ones are reported as skipped. */
  | { readonly kind: 'skipped_ahead'; readonly stop: TrekStop; readonly skipped: readonly TrekStop[] }
  | { readonly kind: 'already_checked_in'; readonly stop: TrekStop }
  /** The trek's own base master QR (or its code): closes the trek. */
  | { readonly kind: 'base_station' }
  /** A real checkpoint, but not on this trek's plan (other route). */
  | { readonly kind: 'off_plan'; readonly message: string }
  /** Not a checkpoint at all (group code, foreign QR, typo). */
  | { readonly kind: 'invalid'; readonly message: string };

export function isAcceptedScan(
  r: CheckpointScanResolution
): r is Extract<CheckpointScanResolution, { kind: 'expected' | 'skipped_ahead' }> {
  return r.kind === 'expected' || r.kind === 'skipped_ahead';
}

function resolveCheckpointId(trek: ActiveTrek, checkpointId: string): CheckpointScanResolution {
  const progress = getTrekProgress(trek);
  const base = progress.base;
  if (base && base.id === checkpointId) return { kind: 'base_station' };

  const index = progress.stops.findIndex((s) => s.checkpoint.id === checkpointId);
  const stop = progress.stops[index];
  if (!stop) {
    return {
      kind: 'off_plan',
      message: 'This checkpoint is on your route but not in your plan.',
    };
  }
  if (stop.checkIn) return { kind: 'already_checked_in', stop };

  if (trek.returnTrip) {
    return {
      kind: 'off_plan',
      message: 'Your group is turning back. Scan the base station QR when you arrive.',
    };
  }

  const nextIndex = progress.next
    ? progress.stops.findIndex((s) => s.checkpoint.id === progress.next?.checkpoint.id)
    : progress.stops.length;
  if (index === nextIndex) return { kind: 'expected', stop };
  if (index > nextIndex) {
    return { kind: 'skipped_ahead', stop, skipped: progress.stops.slice(nextIndex, index) };
  }
  // Earlier, never-scanned checkpoint behind the group.
  return {
    kind: 'off_plan',
    message: `${stop.label} is behind you. Scan ${progress.next?.label ?? 'the next checkpoint'} instead.`,
  };
}

/** Resolves a raw QR payload (`rb:cp:<routeId>:<cpId>`) or a typed code (`LAM-01`). */
export function resolveCheckpointScan(trek: ActiveTrek, raw: string): CheckpointScanResolution {
  const input = (raw ?? '').trim();
  if (!input) return { kind: 'invalid', message: 'Enter the code printed under the QR.' };

  const parsed = parseRescueBeaconQr(input);
  if (parsed) {
    if (parsed.kind === 'base') {
      return trek.baseStationId === parsed.stationId
        ? { kind: 'base_station' }
        : { kind: 'off_plan', message: 'That base station QR belongs to a different trailhead.' };
    }
    if (parsed.kind === 'group') {
      return {
        kind: 'invalid',
        message: 'That’s a group join code. Point at the checkpoint QR on the signpost.',
      };
    }
    if (parsed.routeId !== trek.route.id) {
      return {
        kind: 'off_plan',
        message: `This checkpoint belongs to another route, not ${trek.route.name}.`,
      };
    }
    const known = trek.route.checkpoints.some((c) => c.id === parsed.checkpointId);
    return known
      ? resolveCheckpointId(trek, parsed.checkpointId)
      : { kind: 'off_plan', message: 'This checkpoint is not part of your route.' };
  }

  if (input.includes(':') || /^https?:/i.test(input)) {
    return { kind: 'invalid', message: 'This isn’t a RescueBeacon checkpoint QR.' };
  }

  const code = normalizeCheckpointCode(input);
  // Phase 5: the base station code (e.g. SYB-01) closes the trek, like its master QR.
  if (trek.baseStationCode && code === normalizeCheckpointCode(trek.baseStationCode)) {
    return { kind: 'base_station' };
  }
  if (!MANUAL_CODE_PATTERN.test(code)) {
    return { kind: 'invalid', message: 'Codes look like LAM-01 (3 letters, dash, 2 digits).' };
  }
  const match = trek.route.checkpoints.find((c) => checkpointManualCode(c) === code);
  return match
    ? resolveCheckpointId(trek, match.id)
    : { kind: 'off_plan', message: `No checkpoint on ${trek.route.name} uses code ${code}.` };
}

/** Demo / simulator fallback: the payload printed on the next expected checkpoint. */
export function nextCheckpointQrPayload(trek: ActiveTrek): string | null {
  if (trek.returnTrip) return null;
  return getTrekProgress(trek).next?.checkpoint.qrCodePayload ?? null;
}

// ─── Headcount ──────────────────────────────────────────────────────────────

export interface HeadcountAssessment {
  readonly canSend: boolean;
  readonly allPresent: boolean;
  readonly missing: number;
  /** Footer hint under "Send check-in". */
  readonly hint: string;
}

/** `present` is null until the scanner picks a number (the design starts at "—"). */
export function assessHeadcount(present: number | null, groupSize: number): HeadcountAssessment {
  if (present === null) {
    return { canSend: false, allPresent: false, missing: 0, hint: 'Pick a headcount before sending' };
  }
  if (present < 1 || present > groupSize) {
    return {
      canSend: false,
      allPresent: false,
      missing: 0,
      hint: `Headcount must be between 1 and ${groupSize}`,
    };
  }
  const missing = groupSize - present;
  return {
    canSend: true,
    allPresent: missing === 0,
    missing,
    hint:
      missing === 0
        ? 'Everyone is here'
        : `${missing} missing — the base will see a headcount mismatch`,
  };
}

// ─── Split group ────────────────────────────────────────────────────────────

/**
 * Group 1 keeps this phone (the scanner) and continues; Group 2 turns back.
 * Returns an error message, or null when the split is valid.
 */
export function validateSplit(
  members: readonly Pick<GroupMember, 'id'>[],
  turningBackIds: readonly string[],
  scannerMemberId: string | null
): string | null {
  const ids = new Set(members.map((m) => m.id));
  const back = turningBackIds.filter((id) => ids.has(id));
  if (back.length === 0) return 'Tap at least one member to move them to Group 2.';
  if (scannerMemberId && back.includes(scannerMemberId)) {
    return 'The scanner phone stays with Group 1.';
  }
  if (back.length >= members.length) return 'Group 1 needs at least one member.';
  return null;
}

// ─── Plan v2 (Edit next ETA) ────────────────────────────────────────────────

export type ItineraryRevision =
  | { readonly ok: true; readonly itinerary: Itinerary; readonly deltaMinutes: number }
  | { readonly ok: false; readonly message: string };

/**
 * "Edit next ETA (creates plan v2)": moves `checkpointId`'s ETA by `deltaMinutes`. Later stops
 * move with it and keep their planned walking times, up to the next night: the group still leaves
 * at 07:30 the morning after, so the days beyond keep their ETAs.
 */
export function reviseItineraryEta(params: {
  itinerary: Itinerary;
  checkpointId: string;
  deltaMinutes: number;
  nowMs: number;
  revisionId: string;
}): ItineraryRevision {
  const { itinerary, checkpointId, deltaMinutes, nowMs, revisionId } = params;
  const index = itinerary.plannedCheckpoints.findIndex((p) => p.checkpointId === checkpointId);
  if (index < 0) return { ok: false, message: 'That checkpoint is not on your plan.' };
  if (!Number.isFinite(deltaMinutes) || deltaMinutes === 0) {
    return { ok: false, message: 'Choose how much later or earlier you expect to arrive.' };
  }
  const target = itinerary.plannedCheckpoints[index]!;
  const newEtaMs = new Date(target.etaISO).getTime() + deltaMinutes * MINUTE_MS;
  if (newEtaMs <= nowMs) return { ok: false, message: 'The new ETA must be in the future.' };

  let move = deltaMinutes * MINUTE_MS;
  const plannedCheckpoints = itinerary.plannedCheckpoints.map((p, i) => {
    if (i < index) return p;
    const before = new Date(p.etaISO).getTime();
    const after = before + move;
    move =
      legDepartureMs(after, p.isOvernightStop, TREK_UTC_OFFSET) -
      legDepartureMs(before, p.isOvernightStop, TREK_UTC_OFFSET);
    return { ...p, etaISO: new Date(after).toISOString() };
  });

  return {
    ok: true,
    deltaMinutes,
    itinerary: {
      ...itinerary,
      id: revisionId,
      version: itinerary.version + 1,
      supersedesVersion: itinerary.version,
      createdAt: new Date(nowMs).toISOString(),
      plannedCheckpoints,
    },
  };
}

// ─── Turn back ──────────────────────────────────────────────────────────────

/** A walking day. Past this, the way back continues at 07:30 the next morning. */
const WALKING_DAY_MINUTES = 8 * 60;

/**
 * ETA back at base when turning back at `fromCheckpointId`: the forecast for every leg in
 * reverse, with a night in between when it is more than a day's walk.
 */
export function estimateReturnEtaMs(
  trek: ActiveTrek,
  fromCheckpointId: string,
  departedAtMs: number
): number {
  const ordered = [...trek.route.checkpoints].sort((a, b) => a.order - b.order);
  const winding = windingFactor(trek.route.totalDistanceKm, ordered);
  let nowMs = departedAtMs;
  let walkedToday = 0;
  for (let i = ordered.findIndex((c) => c.id === fromCheckpointId); i > 0; i -= 1) {
    const { expected } = forecastLeg({
      leg: toLeg(ordered[i]!, ordered[i - 1]!, winding),
      fitness: trek.itinerary.declaredFitness,
      groupSize: trek.group.groupSize,
    });
    if (walkedToday > 0 && walkedToday + expected > WALKING_DAY_MINUTES) {
      nowMs = legDepartureMs(nowMs, true, TREK_UTC_OFFSET);
      walkedToday = 0;
    }
    nowMs += expected * MINUTE_MS;
    walkedToday += expected;
  }
  return nowMs;
}

// ─── What will be shared ────────────────────────────────────────────────────

export interface SharedField {
  readonly label: string;
  readonly value: string;
}

const DIRECTION_LABEL: Record<CheckInDirection, string> = {
  continue: 'Continuing',
  turn_back: 'Turning back',
  split: 'Splitting',
};

/**
 * Exactly what a check-in sends to the base station (and nothing else).
 * Shown in the "What will be shared" accordion before sending.
 */
export function describeSharedCheckIn(params: {
  checkpointLabel: string;
  checkpointName: string;
  timeLabel: string;
  present: number | null;
  groupSize: number;
  direction: CheckInDirection;
  batteryPct: number | null;
  itineraryVersion: number;
}): readonly SharedField[] {
  return [
    { label: 'Checkpoint', value: `${params.checkpointLabel} · ${params.checkpointName}` },
    { label: 'Time', value: params.timeLabel },
    {
      label: 'Headcount',
      value: params.present === null ? '—' : `${params.present} of ${params.groupSize}`,
    },
    { label: 'Next direction', value: DIRECTION_LABEL[params.direction] },
    { label: 'Battery', value: params.batteryPct === null ? 'Unknown' : `${params.batteryPct}%` },
    { label: 'Plan', value: `v${params.itineraryVersion}` },
  ];
}

/** Never sent with a check-in — listed so the privacy promise is explicit. */
export const NOT_SHARED_WITH_CHECK_IN = 'Not shared: live GPS, messages, photos or contacts.';
