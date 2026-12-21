import type { DeliveryState } from '../entities/trek.entity';
import type { ActiveTrek } from '../entities/trekPlan.entity';
import type { CheckInDirection, TrekCheckIn } from '../entities/trekStatus.entity';
import { formatIsoTime24h } from '../formatters/trekTime.formatters';
import { totalHikers } from './trekGroup';
import { describeSegment, formatSegmentLabel, getTrekProgress } from './trekStatus';

/**
 * Phase 5 — Activity Log & Outbox (pure). Every record the trek produced, newest
 * first, each with its own delivery state so "Queued" vs "Delivered" stays honest.
 */

export type ActivityCategory = 'checkins' | 'plans' | 'alerts';
export type ActivityFilter = 'all' | ActivityCategory;

export const ACTIVITY_FILTERS: readonly { id: ActivityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'checkins', label: 'Check-ins' },
  { id: 'plans', label: 'Plans' },
  { id: 'alerts', label: 'Alerts' },
];

export type ActivityKind =
  | 'trek_started'
  | 'check_in'
  | 'plan_revised'
  | 'return_plan'
  | 'split'
  | 'ok_ping'
  | 'sos';

export interface ActivityEntry {
  readonly id: string;
  readonly kind: ActivityKind;
  readonly category: ActivityCategory;
  readonly title: string;
  readonly detail: string;
  readonly timestamp: string;
  readonly deliveryState: DeliveryState;
}

const DIRECTION_LABELS: Record<CheckInDirection, string> = {
  continue: 'Continue',
  turn_back: 'Turn back',
  split: 'Split',
};

/** Order for records sharing a timestamp, newest-first (the check-in sits above its base row). */
const KIND_RANK: Record<ActivityKind, number> = {
  sos: 0,
  ok_ping: 1,
  split: 2,
  return_plan: 3,
  plan_revised: 4,
  check_in: 5,
  trek_started: 6,
};

function hikers(n: number): string {
  return `${n} ${n === 1 ? 'hiker' : 'hikers'}`;
}

function headcountText(c: TrekCheckIn): string {
  return c.allPresent ? hikers(c.membersPresent) : `${c.membersPresent} of ${hikers(c.membersDeclared)}`;
}

export function buildActivityLog(trek: ActiveTrek): ActivityEntry[] {
  const progress = getTrekProgress(trek);
  const stopById = new Map(progress.stops.map((s) => [s.checkpoint.id, s]));
  const stopTitle = (checkpointId: string) => {
    const stop = stopById.get(checkpointId);
    return stop ? `${stop.label} · ${stop.checkpoint.name}` : 'Checkpoint';
  };
  const entries: ActivityEntry[] = [];

  entries.push({
    id: `${trek.id}_start`,
    kind: 'trek_started',
    category: 'plans',
    title: 'Base · Plan v1 started',
    detail: `${formatIsoTime24h(trek.startedAt)} · ${progress.base?.name ?? 'Base station'} · ${hikers(totalHikers(trek))}`,
    timestamp: trek.startedAt,
    deliveryState: 'delivered',
  });

  let version = 1;
  for (const c of trek.checkIns) {
    const time = formatIsoTime24h(c.timestamp);
    const label = stopById.get(c.checkpointId)?.label ?? 'checkpoint';
    entries.push({
      id: c.id,
      kind: 'check_in',
      category: 'checkins',
      title: stopTitle(c.checkpointId),
      detail: `${time} · ${DIRECTION_LABELS[c.direction]} · ${headcountText(c)}`,
      timestamp: c.timestamp,
      deliveryState: c.deliveryState,
    });
    if (c.itineraryVersion > version) {
      version = c.itineraryVersion;
      entries.push({
        id: `${c.id}_plan`,
        kind: 'plan_revised',
        category: 'plans',
        title: `Plan v${version} · ETA edited`,
        detail: `${time} · Saved with the ${label} check-in`,
        timestamp: c.timestamp,
        deliveryState: c.deliveryState,
      });
    }
    if (c.direction === 'turn_back' && trek.returnTrip?.fromCheckpointId === c.checkpointId) {
      entries.push({
        id: `${c.id}_return`,
        kind: 'return_plan',
        category: 'plans',
        title: 'Return plan · heading to base',
        detail: `${time} · Turned back at ${label} · Base ETA ${formatIsoTime24h(trek.returnTrip.etaISO)}`,
        timestamp: c.timestamp,
        deliveryState: c.deliveryState,
      });
    }
  }

  for (const split of trek.splits) {
    const checkIn = trek.checkIns.find((c) => c.checkpointId === split.atCheckpointId);
    const label = stopById.get(split.atCheckpointId)?.label ?? 'checkpoint';
    entries.push({
      id: split.id,
      kind: 'split',
      category: 'alerts',
      title: `Group split · ${label}`,
      detail: `${formatIsoTime24h(split.createdAt)} · ${split.memberNames.join(', ')} turning back · ${
        split.hasScannerPhone ? 'has the app' : 'no scanner phone'
      }`,
      timestamp: split.createdAt,
      deliveryState: checkIn?.deliveryState ?? 'delivered',
    });
  }

  for (const ping of trek.statusPings) {
    entries.push({
      id: ping.id,
      kind: 'ok_ping',
      category: 'alerts',
      title: 'I’m OK · status update',
      detail: `${formatIsoTime24h(ping.timestamp)} · Sent while running late`,
      timestamp: ping.timestamp,
      deliveryState: ping.deliveryState,
    });
  }

  if (trek.sos) {
    const where = formatSegmentLabel(
      describeSegment(progress, trek.sos.fromCheckpointId, trek.sos.toCheckpointId)
    );
    entries.push({
      id: trek.sos.id,
      kind: 'sos',
      category: 'alerts',
      title: `SOS · ${where}`,
      detail: `${formatIsoTime24h(trek.sos.triggeredAt)} · ${hikers(trek.sos.headcount)}${
        trek.sos.batteryPct !== null ? ` · ${Math.round(trek.sos.batteryPct)}% battery` : ''
      }`,
      timestamp: trek.sos.triggeredAt,
      deliveryState: trek.sos.deliveryState,
    });
  }

  return entries.sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    return diff !== 0 ? diff : KIND_RANK[a.kind] - KIND_RANK[b.kind];
  });
}

export function filterActivity(
  entries: readonly ActivityEntry[],
  filter: ActivityFilter
): ActivityEntry[] {
  return filter === 'all' ? [...entries] : entries.filter((e) => e.category === filter);
}

/** Records still waiting for signal (queued) or that need a manual retry (failed). */
export function countPendingDelivery(entries: readonly ActivityEntry[]): number {
  return entries.filter((e) => e.deliveryState === 'queued' || e.deliveryState === 'failed').length;
}

export function isPendingDelivery(state: DeliveryState): boolean {
  return state === 'queued' || state === 'failed';
}
