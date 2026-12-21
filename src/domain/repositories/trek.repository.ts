import type { AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import type {
  ActiveTrek,
  CheckInDirection,
  BaseStation,
  PastTrekSummary,
  Route,
  TrekDraft,
} from '@/domain/entities';

export interface StartTrekInput {
  readonly userId: string;
  readonly emergencyContactName: string;
  readonly draft: TrekDraft;
  /** Defaults to "now"; injectable for tests & demo replays */
  readonly startDate?: Date;
}

/**
 * Abstract trek repository contract (Phase 2+).
 * Implemented today by DemoTrekService (local, persistent, offline);
 * tomorrow by an Express/MongoDB adapter — stores and screens stay unchanged.
 */
export interface ITrekRepository {
  /** Accepts a raw QR payload (`rb:base:<id>`) OR a manual station code (`SYB-01`). */
  resolveBaseStation(payloadOrCode: string): Promise<Result<BaseStation, AppError>>;
  /** Demo/simulator fallback: the payload printed on the default demo base QR. */
  getDemoBaseQrPayload(): string;

  listRoutesForStation(stationId: string): Promise<Result<Route[], AppError>>;
  getRoute(routeId: string): Promise<Result<Route, AppError>>;

  getActiveTrek(userId: string): Promise<Result<ActiveTrek | null, AppError>>;
  listPastTreks(userId: string): Promise<Result<PastTrekSummary[], AppError>>;

  startTrek(input: StartTrekInput): Promise<Result<ActiveTrek, AppError>>;
  /** Closes the active trek and moves it to history (Phase 5 adds the full completion flow). */
  endActiveTrek(userId: string): Promise<Result<PastTrekSummary, AppError>>;

  // ── Phase 3: live status ────────────────────────────────────────────────
  /**
   * Records a checkpoint check-in after a QR scan + headcount (Phase 4). Atomic: the
   * check-in, an optional plan v2, a split and a turn-back are saved together or not at all.
   */
  recordCheckIn(userId: string, input: CheckInInput): Promise<Result<ActiveTrek, AppError>>;
  /** "I'm OK — send status" while late. */
  sendStatusPing(userId: string, input: DeliveryInput): Promise<Result<ActiveTrek, AppError>>;
  /** Saves an SOS for the given segment. Saved locally first; delivery may be queued. */
  raiseSos(userId: string, input: RaiseSosInput): Promise<Result<ActiveTrek, AppError>>;
  /** Clears an SOS (demo / false alarm). */
  cancelSos(userId: string): Promise<Result<ActiveTrek, AppError>>;
  /** Marks every queued record as delivered once signal returns. */
  flushOutbox(userId: string): Promise<Result<ActiveTrek | null, AppError>>;
}

export interface DeliveryInput {
  /** false → the record is stored as `queued` until flushOutbox runs. */
  readonly online: boolean;
  /** Defaults to now; the demo clock passes a shifted time. */
  readonly at?: Date;
}

export interface CheckInInput extends DeliveryInput {
  readonly checkpointId: string;
  readonly membersPresent: number;
  /** Defaults to 'continue'. */
  readonly direction?: CheckInDirection;
  readonly batteryPct?: number | null;
  /** "Edit next ETA (creates plan v2)": shift the next stop (and later ones). */
  readonly etaRevision?: { readonly checkpointId: string; readonly deltaMinutes: number } | null;
  /** direction 'split': member ids moving to Group 2 (turning back). */
  readonly splitMemberIds?: readonly string[];
}

export interface RaiseSosInput extends DeliveryInput {
  readonly fromCheckpointId: string | null;
  readonly toCheckpointId: string | null;
}
