import type { AppError } from '@/core/errors/AppError';
import type { Result } from '@/core/result/Result';
import type {
  ActiveTrek,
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
}
