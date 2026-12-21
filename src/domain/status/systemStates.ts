import type { ActiveTrek } from '../entities/trekPlan.entity';
import { ESCALATION_RULES } from './trekStatus';

/**
 * Phase 6 — shared system states (pure): the offline / sync card and the
 * "QR not recognised" copy, so every screen describes them the same way.
 */

export interface OutboxSummary {
  /** Queued checkpoint check-ins ("scans"). */
  readonly scans: number;
  /** Queued OK pings and SOS. */
  readonly alerts: number;
  readonly total: number;
}

export function summarizeOutbox(
  trek: Pick<ActiveTrek, 'checkIns' | 'statusPings' | 'sos'>
): OutboxSummary {
  const pending = (state: string) => state === 'queued' || state === 'failed';
  const scans = trek.checkIns.filter((c) => pending(c.deliveryState)).length;
  const alerts =
    trek.statusPings.filter((p) => pending(p.deliveryState)).length +
    (trek.sos && pending(trek.sos.deliveryState) ? 1 : 0);
  return { scans, alerts, total: scans + alerts };
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "1 scan", "2 scans, 1 alert", "1 alert". */
export function describeQueued(summary: OutboxSummary): string {
  const parts: string[] = [];
  if (summary.scans > 0) parts.push(plural(summary.scans, 'scan', 'scans'));
  if (summary.alerts > 0) parts.push(plural(summary.alerts, 'alert', 'alerts'));
  return parts.join(', ');
}

export interface SyncStateCopy {
  readonly title: string;
  readonly body: string;
  /** Shown as a badge, e.g. "14% battery" (only when low). */
  readonly batteryBadge: string | null;
  readonly offline: boolean;
  readonly showRetry: boolean;
}

/**
 * The offline / sync card. Null when there's nothing worth saying
 * (online, nothing waiting, battery fine).
 */
export function describeSyncState(params: {
  online: boolean;
  outbox: OutboxSummary;
  batteryPct: number | null;
}): SyncStateCopy | null {
  const { online, outbox, batteryPct } = params;
  const lowBattery = batteryPct !== null && batteryPct <= ESCALATION_RULES.lowBatteryPct;
  const batteryBadge = lowBattery ? `${Math.round(batteryPct)}% battery` : null;
  const powerTip = lowBattery ? ' Battery is low: dim the screen and keep the phone warm.' : '';

  if (!online) {
    return {
      title: outbox.total > 0 ? `Offline · ${describeQueued(outbox)} queued` : 'Offline',
      body:
        outbox.total > 0
          ? `Saved on this phone with a timestamp. Sends on the next signal.${powerTip}`
          : `Check-ins and alerts are saved on this phone until signal returns.${powerTip}`,
      batteryBadge,
      offline: true,
      showRetry: outbox.total > 0,
    };
  }
  if (outbox.total > 0) {
    return {
      title: `Back online · ${describeQueued(outbox)} waiting`,
      body: `Sending what was saved while offline.${powerTip}`,
      batteryBadge,
      offline: false,
      showRetry: true,
    };
  }
  if (lowBattery) {
    return {
      title: 'Low battery',
      body: 'Conserve power between scans: dim the screen and keep the phone warm.',
      batteryBadge,
      offline: false,
      showRetry: false,
    };
  }
  return null;
}

export type ScanProblemKind = 'invalid' | 'off_plan';

export interface ScanProblemCopy {
  readonly title: string;
  readonly body: string;
}

/** Copy for a rejected scan; the specific reason from the resolver is kept in the body. */
export function describeScanProblem(kind: ScanProblemKind, reason: string): ScanProblemCopy {
  if (kind === 'invalid') {
    return {
      title: 'QR code not recognised',
      body: `${reason} Wipe moisture from the tag or enter the code printed under it.`,
    };
  }
  return { title: 'Off-plan QR', body: reason };
}
