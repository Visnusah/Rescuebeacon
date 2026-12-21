import type { ActiveTrek, PastTrekSummary, TrekClosedVia } from '../entities/trekPlan.entity';
import { formatShortDate } from '../formatters/trekTime.formatters';
import { totalHikers } from './trekGroup';
import { getTrekProgress } from './trekStatus';

/**
 * Phase 5 — Trek Complete (pure): closing the trek at base, the history summary,
 * and the shareable text.
 */

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

/** "2 days · 14h 20m", "1 day · 3h", "14h 20m", "45m". */
export function formatTrekDuration(durationMs: number): string {
  const total = Math.max(0, Math.round(durationMs / MINUTE_MS));
  const days = Math.floor(total / DAY_MINUTES);
  const rest = total % DAY_MINUTES;
  const h = Math.floor(rest / 60);
  const m = rest % 60;
  const time = h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
  if (days === 0) return time;
  const dayText = `${days} ${days === 1 ? 'day' : 'days'}`;
  return rest === 0 ? dayText : `${dayText} · ${time}`;
}

export interface BuildPastTrekInput {
  readonly endedAt: Date;
  /** Hikers counted back at base (null = closed without a headcount). */
  readonly membersBack: number | null;
  readonly closedVia: TrekClosedVia;
}

export function buildPastTrekSummary(trek: ActiveTrek, input: BuildPastTrekInput): PastTrekSummary {
  const progress = getTrekProgress(trek);
  const endedMs = input.endedAt.getTime();
  const elapsedMs = Math.max(0, endedMs - new Date(trek.startedAt).getTime());
  const membersTotal = totalHikers(trek);
  const lastEtaMs = progress.stops[progress.stops.length - 1]?.etaMs ?? null;
  const finishedEarly =
    !!trek.returnTrip ||
    progress.completedCount < progress.stops.length ||
    (lastEtaMs !== null && endedMs < lastEtaMs);
  const membersBack =
    input.membersBack === null ? null : Math.max(0, Math.min(membersTotal, input.membersBack));

  return {
    id: trek.id,
    routeId: trek.route.id,
    routeName: trek.route.name,
    startedAt: trek.startedAt,
    endedAt: input.endedAt.toISOString(),
    durationDays: Math.max(1, Math.ceil(elapsedMs / (DAY_MINUTES * MINUTE_MS))),
    hikerCount: membersTotal,
    status: finishedEarly ? 'returned_early' : 'closed',
    checkpointsScanned: progress.completedCount,
    checkpointsPlanned: progress.stops.length,
    membersBack,
    allSafe: membersBack === null ? null : membersBack >= membersTotal && !trek.sos,
    closedVia: input.closedVia,
  };
}

export interface CompletionRow {
  readonly label: string;
  readonly value: string;
}

/** Duration · Checkpoints · Group size rows for the Trek Complete card. */
export function describeCompletion(summary: PastTrekSummary): CompletionRow[] {
  const durationMs = new Date(summary.endedAt).getTime() - new Date(summary.startedAt).getTime();
  const rows: CompletionRow[] = [{ label: 'Duration', value: formatTrekDuration(durationMs) }];
  if (typeof summary.checkpointsPlanned === 'number') {
    rows.push({
      label: 'Checkpoints',
      value: `${summary.checkpointsScanned ?? 0} of ${summary.checkpointsPlanned} scanned`,
    });
  }
  const hikers = `${summary.hikerCount} ${summary.hikerCount === 1 ? 'hiker' : 'hikers'}`;
  let safety = 'Not counted';
  if (summary.membersBack !== null && summary.membersBack !== undefined) {
    safety = summary.allSafe
      ? 'All safe'
      : `${summary.membersBack} of ${summary.hikerCount} back`;
  }
  rows.push({ label: 'Group size', value: `${hikers} · ${safety}` });
  return rows;
}

/** Plain-text summary for the share sheet. Contains no GPS, contacts or member names. */
export function buildShareSummary(summary: PastTrekSummary): string {
  const lines = [
    `RescueBeacon · ${summary.routeName}`,
    `${summary.status === 'returned_early' ? 'Returned early' : 'Trip closed'} · ${formatShortDate(summary.endedAt)}`,
    ...describeCompletion(summary).map((r) => `${r.label}: ${r.value}`),
  ];
  return lines.join('\n');
}
