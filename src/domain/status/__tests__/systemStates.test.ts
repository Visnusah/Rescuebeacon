/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import {
  describeQueued,
  describeScanProblem,
  describeSyncState,
  summarizeOutbox,
} from '../systemStates';
import { checkIn, iso, makeTrek } from './trekFixture';

const queuedTrek = makeTrek({
  checkIns: [checkIn('cp_a', 230), { ...checkIn('cp_b', 470), deliveryState: 'queued' }],
  statusPings: [{ id: 'p', timestamp: iso(500), deliveryState: 'queued' }],
  sos: {
    id: 's',
    triggeredAt: iso(510),
    fromCheckpointId: 'cp_b',
    toCheckpointId: 'cp_c',
    headcount: 3,
    batteryPct: 14,
    deliveryState: 'queued',
  },
});

describe('summarizeOutbox', () => {
  it('counts queued scans and alerts separately', () => {
    expect(summarizeOutbox(makeTrek())).toEqual({ scans: 0, alerts: 0, total: 0 });
    expect(summarizeOutbox(queuedTrek)).toEqual({ scans: 1, alerts: 2, total: 3 });
  });

  it('describes the queue in words', () => {
    expect(describeQueued({ scans: 1, alerts: 0, total: 1 })).toBe('1 scan');
    expect(describeQueued({ scans: 2, alerts: 1, total: 3 })).toBe('2 scans, 1 alert');
    expect(describeQueued({ scans: 0, alerts: 2, total: 2 })).toBe('2 alerts');
  });
});

describe('describeSyncState', () => {
  const one = { scans: 1, alerts: 0, total: 1 };
  const none = { scans: 0, alerts: 0, total: 0 };

  it('matches the design when offline with a queued scan and low battery', () => {
    const s = describeSyncState({ online: false, outbox: one, batteryPct: 14 });
    expect(s?.title).toBe('Offline · 1 scan queued');
    expect(s?.batteryBadge).toBe('14% battery');
    expect(s?.showRetry).toBe(true);
    expect(s?.body).toContain('Battery is low');
  });

  it('stays quiet online with nothing waiting and enough battery', () => {
    expect(describeSyncState({ online: true, outbox: none, batteryPct: 80 })).toBeNull();
    expect(describeSyncState({ online: true, outbox: none, batteryPct: null })).toBeNull();
  });

  it('covers offline-empty, back-online and low-battery-only', () => {
    const offline = describeSyncState({ online: false, outbox: none, batteryPct: 60 });
    expect(offline?.title).toBe('Offline');
    expect(offline?.showRetry).toBe(false);
    expect(offline?.batteryBadge).toBeNull();

    const back = describeSyncState({ online: true, outbox: one, batteryPct: 60 });
    expect(back?.title).toBe('Back online · 1 scan waiting');
    expect(back?.offline).toBe(false);

    const low = describeSyncState({ online: true, outbox: none, batteryPct: 20 });
    expect(low?.title).toBe('Low battery');
    expect(low?.showRetry).toBe(false);
  });
});

describe('describeScanProblem', () => {
  it('uses the design title for unrecognised codes and keeps the reason', () => {
    const p = describeScanProblem('invalid', 'This isn’t a RescueBeacon checkpoint QR.');
    expect(p.title).toBe('QR code not recognised');
    expect(p.body).toContain('This isn’t a RescueBeacon checkpoint QR.');
    expect(p.body).toContain('enter the code');
    expect(describeScanProblem('off_plan', 'Other route.')).toEqual({
      title: 'Off-plan QR',
      body: 'Other route.',
    });
  });
});
