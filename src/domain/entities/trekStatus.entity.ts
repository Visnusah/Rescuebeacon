import type { DeliveryState, EscalationLevel } from './trek.entity';

/**
 * Phase 3 — live status records attached to an ActiveTrek.
 * Every record carries its own deliveryState so the UI can show
 * "Queued" (offline) vs "Delivered" honestly, per item.
 */

/** What the group does after a checkpoint (Scan Result sheet → "Next direction"). */
export type CheckInDirection = 'continue' | 'turn_back' | 'split';

/** A checkpoint check-in, created by the Phase 4 scan → headcount → send flow. */
export interface TrekCheckIn {
  readonly id: string;
  readonly checkpointId: string;
  readonly timestamp: string;
  /** Hikers physically at the checkpoint when scanned. */
  readonly membersPresent: number;
  /** Group size the scanner expected (after any earlier split). */
  readonly membersDeclared: number;
  readonly allPresent: boolean;
  readonly direction: CheckInDirection;
  /** Scanner phone battery at check-in (null = unknown). */
  readonly batteryPct: number | null;
  /** Itinerary version in force after this check-in (v2+ if the ETA was edited). */
  readonly itineraryVersion: number;
  readonly deliveryState: DeliveryState;
}

/** Set when the group turns back at a checkpoint: the next target becomes the base. */
export interface TrekReturnTrip {
  readonly fromCheckpointId: string;
  readonly departedAt: string;
  readonly etaISO: string;
}

/** A child group that split off at a checkpoint and is turning back without this phone. */
export interface TrekSplit {
  readonly id: string;
  readonly childGroupId: string;
  readonly atCheckpointId: string;
  readonly createdAt: string;
  readonly memberIds: readonly string[];
  readonly memberNames: readonly string[];
  /** True if someone in the child group has the app (can scan on their own). */
  readonly hasScannerPhone: boolean;
}

/** "I'm OK — send status" ping, used when the group is late (Orange). */
export interface TrekStatusPing {
  readonly id: string;
  readonly timestamp: string;
  readonly deliveryState: DeliveryState;
}

/** An SOS raised between two checkpoints (or between base and the first checkpoint). */
export interface TrekSos {
  readonly id: string;
  readonly triggeredAt: string;
  /** null = the group had not checked in anywhere yet (still between base and CP A). */
  readonly fromCheckpointId: string | null;
  /** null = the group was past the final checkpoint. */
  readonly toCheckpointId: string | null;
  /** Phase 5: hikers with the group (last check-in headcount, else group size). */
  readonly headcount: number;
  /** Phase 5: phone battery when the SOS was raised (null = unknown). */
  readonly batteryPct: number | null;
  readonly deliveryState: DeliveryState;
}

export type EscalationReason =
  | 'on_schedule'
  | 'late_transit'
  | 'low_battery_silence'
  | 'ok_ping_received'
  | 'manual_sos'
  | 'all_checkpoints_done';

export interface EscalationLadderStep {
  readonly level: EscalationLevel;
  readonly label: string;
  readonly meaning: string;
  readonly whatToDo: string;
}
