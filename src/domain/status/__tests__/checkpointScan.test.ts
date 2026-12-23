/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Checkpoint, Itinerary, Route } from '../../entities/trek.entity';
import type { ActiveTrek } from '../../entities/trekPlan.entity';
import type { TrekCheckIn } from '../../entities/trekStatus.entity';
import {
  assessHeadcount,
  checkpointManualCode,
  describeSharedCheckIn,
  estimateReturnEtaMs,
  isAcceptedScan,
  nextCheckpointQrPayload,
  resolveCheckpointScan,
  reviseItineraryEta,
  validateSplit,
} from '../checkpointScan';
import { computeTrekStatus, getTrekProgress } from '../trekStatus';

const cp = (
  id: string,
  name: string,
  order: number,
  lat: number,
  lng: number,
  el: number
): Checkpoint => ({
  id,
  name,
  qrCodePayload: `rb:cp:rt_langtang:${id}`,
  lat,
  lng,
  elevationM: el,
  order,
  isOvernightStop: false,
  wardViewerUserId: null,
});

const ROUTE: Route = {
  id: 'rt_langtang',
  name: 'Langtang Valley Loop',
  region: 'Rasuwa',
  difficulty: 'challenging',
  totalDistanceKm: 34.2,
  maxElevationM: 3870,
  checkpoints: [
    cp('cp_start', 'Syabrubesi Trailhead', 0, 28.1606, 85.3446, 1503),
    cp('cp_a', 'Lama Hotel', 1, 28.1626, 85.4298, 2470),
    cp('cp_b', 'Langtang Village', 2, 28.2128, 85.5131, 3430),
    cp('cp_c', 'Kyanjin Gompa', 3, 28.2117, 85.5627, 3870),
  ],
};

const T0 = Date.UTC(2026, 10, 14, 2, 15);
const min = (m: number) => T0 + m * 60_000;
const iso = (m: number) => new Date(min(m)).toISOString();

const ITINERARY: Itinerary = {
  id: 'itn_1',
  groupId: 'grp_1',
  version: 1,
  supersedesVersion: null,
  plannedCheckpoints: [
    { checkpointId: 'cp_a', etaISO: iso(240), isOvernightStop: false },
    { checkpointId: 'cp_b', etaISO: iso(480), isOvernightStop: true },
    { checkpointId: 'cp_c', etaISO: iso(1500), isOvernightStop: false },
  ],
  declaredFitness: 'steady',
  createdAt: iso(0),
};

function checkIn(checkpointId: string, at: number): TrekCheckIn {
  return {
    id: `ci_${checkpointId}`,
    checkpointId,
    timestamp: iso(at),
    membersPresent: 3,
    membersDeclared: 3,
    allPresent: true,
    direction: 'continue',
    batteryPct: 70,
    itineraryVersion: 1,
    deliveryState: 'delivered',
  };
}

function makeTrek(overrides: Partial<ActiveTrek> = {}): ActiveTrek {
  return {
    id: 'trk_1',
    userId: 'usr_1',
    baseStationId: 'stn_syabrubesi',
    route: ROUTE,
    group: {
      id: 'grp_1',
      leaderUserId: 'usr_1',
      routeId: ROUTE.id,
      members: [
        { id: 'm1', name: 'Aarav Khadka', hasApp: true, verifiedAtLastScan: true, role: 'leader' },
        { id: 'm2', name: 'Maya Rai', hasApp: true, verifiedAtLastScan: true, role: 'member' },
        {
          id: 'm3',
          name: 'Tenzin Sherpa',
          hasApp: false,
          verifiedAtLastScan: false,
          role: 'member',
        },
      ],
      groupSize: 3,
      itineraryVersion: 1,
      status: 'active',
      escalationLevel: 'green',
      parentGroupId: null,
    },
    itinerary: ITINERARY,
    groupCode: 'RB-842-K',
    bufferNotes: '',
    emergencyContactName: 'Sita',
    startedAt: iso(0),
    departureShiftMinutes: 0,
    checkIns: [],
    statusPings: [],
    sos: null,
    returnTrip: null,
    splits: [],
    scannerMemberId: null,
    baseStationCode: 'SYB-01',
    ...overrides,
  };
}

describe('checkpointManualCode', () => {
  it('uses 3 letters + 2-digit order', () => {
    expect(checkpointManualCode({ name: 'Lama Hotel', order: 1 })).toBe('LAM-01');
    expect(checkpointManualCode({ name: 'Kyanjin Gompa', order: 3 })).toBe('KYA-03');
    expect(checkpointManualCode({ name: 'Ō', order: 12 })).toBe('XXX-12');
  });
});

describe('resolveCheckpointScan', () => {
  it('accepts the next expected checkpoint by QR or manual code', () => {
    const trek = makeTrek();
    const byQr = resolveCheckpointScan(trek, 'rb:cp:rt_langtang:cp_a');
    expect(byQr.kind).toBe('expected');
    expect(isAcceptedScan(byQr)).toBe(true);
    expect(resolveCheckpointScan(trek, ' lam-01 ').kind).toBe('expected');
  });

  it('accepts a later checkpoint and reports skipped ones', () => {
    const r = resolveCheckpointScan(makeTrek(), 'rb:cp:rt_langtang:cp_b');
    expect(r.kind).toBe('skipped_ahead');
    if (r.kind === 'skipped_ahead') {
      expect(r.stop.label).toBe('CP B');
      expect(r.skipped.map((s) => s.label)).toEqual(['CP A']);
    }
  });

  it('flags already checked-in, off-plan, base and invalid scans', () => {
    const trek = makeTrek({ checkIns: [checkIn('cp_a', 230)] });
    expect(resolveCheckpointScan(trek, 'rb:cp:rt_langtang:cp_a').kind).toBe('already_checked_in');
    expect(resolveCheckpointScan(trek, 'rb:cp:rt_mardi_himal:cp_x').kind).toBe('off_plan');
    expect(resolveCheckpointScan(trek, 'rb:base:stn_syabrubesi').kind).toBe('base_station');
    expect(resolveCheckpointScan(trek, 'rb:base:stn_kande').kind).toBe('off_plan');
    expect(resolveCheckpointScan(trek, ' syb-01 ').kind).toBe('base_station');
    expect(resolveCheckpointScan(trek, 'KND-01').kind).toBe('off_plan');
    expect(resolveCheckpointScan(trek, 'rb:grp:RB-842-K').kind).toBe('invalid');
    expect(resolveCheckpointScan(trek, 'https://example.com').kind).toBe('invalid');
    expect(resolveCheckpointScan(trek, 'LAM01').kind).toBe('invalid');
    expect(resolveCheckpointScan(trek, 'ZZZ-09').kind).toBe('off_plan');
    expect(resolveCheckpointScan(trek, '').kind).toBe('invalid');
  });

  it('points the scanner at base while turning back', () => {
    const trek = makeTrek({
      checkIns: [checkIn('cp_a', 230)],
      returnTrip: { fromCheckpointId: 'cp_a', departedAt: iso(240), etaISO: iso(400) },
    });
    expect(resolveCheckpointScan(trek, 'rb:cp:rt_langtang:cp_b').kind).toBe('off_plan');
    expect(nextCheckpointQrPayload(trek)).toBeNull();
    expect(nextCheckpointQrPayload(makeTrek())).toBe('rb:cp:rt_langtang:cp_a');
  });
});

describe('assessHeadcount', () => {
  it('requires a pick, then flags missing members', () => {
    expect(assessHeadcount(null, 3)).toMatchObject({ canSend: false });
    expect(assessHeadcount(0, 3).canSend).toBe(false);
    expect(assessHeadcount(4, 3).canSend).toBe(false);
    expect(assessHeadcount(3, 3)).toMatchObject({ canSend: true, allPresent: true, missing: 0 });
    expect(assessHeadcount(2, 3)).toMatchObject({ canSend: true, allPresent: false, missing: 1 });
  });
});

describe('validateSplit', () => {
  const members = makeTrek().group.members;
  it('needs someone turning back, someone continuing, and keeps the scanner', () => {
    expect(validateSplit(members, [], 'm1')).not.toBeNull();
    expect(validateSplit(members, ['m1'], 'm1')).toBe('The scanner phone stays with Group 1.');
    expect(validateSplit(members, ['m1', 'm2', 'm3'], null)).not.toBeNull();
    expect(validateSplit(members, ['m3'], 'm1')).toBeNull();
  });
});

describe('reviseItineraryEta', () => {
  it('creates plan v2: the target moves, and the day after the night at B keeps its ETA', () => {
    const r = reviseItineraryEta({
      itinerary: ITINERARY,
      checkpointId: 'cp_b',
      deltaMinutes: 45,
      nowMs: min(300),
      revisionId: 'itn_2',
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.itinerary.version).toBe(2);
    expect(r.itinerary.supersedesVersion).toBe(1);
    expect(r.itinerary.plannedCheckpoints.map((p) => p.etaISO)).toEqual([
      iso(240),
      iso(525),
      iso(1500),
    ]);
  });

  it('moves every later stop on the same day', () => {
    const r = reviseItineraryEta({
      itinerary: {
        ...ITINERARY,
        plannedCheckpoints: ITINERARY.plannedCheckpoints.map((p) => ({
          ...p,
          isOvernightStop: false,
        })),
      },
      checkpointId: 'cp_a',
      deltaMinutes: 30,
      nowMs: min(10),
      revisionId: 'itn_2',
    });
    expect(r.ok && r.itinerary.plannedCheckpoints.map((p) => p.etaISO)).toEqual([
      iso(270),
      iso(510),
      iso(1530),
    ]);
  });

  it('rejects zero deltas, unknown stops and past ETAs', () => {
    const base = { itinerary: ITINERARY, nowMs: min(300), revisionId: 'x' };
    expect(reviseItineraryEta({ ...base, checkpointId: 'cp_b', deltaMinutes: 0 }).ok).toBe(false);
    expect(reviseItineraryEta({ ...base, checkpointId: 'nope', deltaMinutes: 15 }).ok).toBe(false);
    expect(reviseItineraryEta({ ...base, checkpointId: 'cp_b', deltaMinutes: -200 }).ok).toBe(
      false
    );
  });
});

describe('turn back', () => {
  it('estimates a later return ETA and retargets status at base', () => {
    const trek = makeTrek({ checkIns: [{ ...checkIn('cp_a', 230), direction: 'turn_back' }] });
    const eta = estimateReturnEtaMs(trek, 'cp_a', min(240));
    expect(eta).toBeGreaterThan(min(240));
    expect(estimateReturnEtaMs(trek, 'cp_start', min(240))).toBe(min(240));

    const returning: ActiveTrek = {
      ...trek,
      returnTrip: {
        fromCheckpointId: 'cp_a',
        departedAt: iso(240),
        etaISO: new Date(eta).toISOString(),
      },
    };
    const progress = getTrekProgress(returning);
    expect(progress.returning).toBe(true);
    expect(progress.next?.label).toBe('Base');
    const status = computeTrekStatus(returning, min(250));
    expect(status.level).toBe('green');
    expect(status.segment.toLabel).toBe('Base');
    expect(status.window!.expectedMs).toBeGreaterThanOrEqual(eta - 1);
  });

  it('puts a night into a walk back of more than a day', () => {
    const slow = makeTrek();
    const far = estimateReturnEtaMs(slow, 'cp_c', min(240));
    const near = estimateReturnEtaMs(slow, 'cp_a', min(240));
    expect(near).toBeLessThan(min(240 + 8 * 60));
    expect(far).toBeGreaterThan(min(1440));
  });
});

describe('describeSharedCheckIn', () => {
  it('lists exactly the shared fields', () => {
    const fields = describeSharedCheckIn({
      checkpointLabel: 'CP B',
      checkpointName: 'Langtang Village',
      timeLabel: '15:52',
      present: 3,
      groupSize: 3,
      direction: 'continue',
      batteryPct: null,
      itineraryVersion: 2,
    });
    expect(fields.map((f) => f.label)).toEqual([
      'Checkpoint',
      'Time',
      'Headcount',
      'Next direction',
      'Battery',
      'Plan',
    ]);
    expect(fields[2]?.value).toBe('3 of 3');
    expect(fields[4]?.value).toBe('Unknown');
    expect(fields[5]?.value).toBe('v2');
  });
});
