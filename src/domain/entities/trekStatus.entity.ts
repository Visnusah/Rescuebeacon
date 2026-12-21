import type { DeliveryState, EscalationLevel } from './trek.entity';

/**
 * Phase 3 — live status records attached to an ActiveTrek.
 * Every record carries its own deliveryState so the UI can show
 * "Queued" (offline) vs "Delivered" honestly, per item.
 */

/** A checkpoint check-in. Phase 4 (QR scan + headcount sheet) creates these for real. */
export interface TrekCheckIn {
  readonly id: string;
  readonly checkpointId: string;
  readonly timestamp: string;
  readonly membersPresent: number;
  readonly deliveryState: DeliveryState;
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
