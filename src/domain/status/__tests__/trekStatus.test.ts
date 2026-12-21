/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { computeDepartureShiftMinutes } from '../../builders/trekPlan.builder';
import type { Checkpoint, Route } from '../../entities/trek.entity';
import type { ActiveTrek } from '../../entities/trekPlan.entity';
import {
  formatCountdownHM,
  formatDurationShort,
  formatOverdueHM,
} from '../../formatters/trekTime.formatters';
import {
  computeTrekStatus,
  describeSegment,
  ESCALATION_LADDER,
  ESCALATION_RULES,
  formatSegmentLabel,
  getTrekProgress,
} from '../trekStatus';

const cp = (
  id: string,
  name: string,
  order: number,
  lat: number,
  lng: number,
  elevationM: number
): Checkpoint => ({
  id,
  name,
  qrCodePayload: `rb:cp:rt_langtang:${id}`,
  lat,
  lng,
  elevationM,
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
    cp('cp_start', 'Syabrubesi', 0, 28.1606, 85.3446, 1503),
    cp('cp_a', 'Lama Hotel', 1, 28.1626, 85.4298, 2470),
    cp('cp_b', 'Langtang Village', 2, 28.2128, 85.5131, 3430),
    cp('cp_c', 'Kyanjin Gompa', 3, 28.2117, 85.5627, 3870),
  ],
};

const T0 = Date.UTC(2026, 10, 14, 2, 15); // trek start
const min = (m: number) => T0 + m * 60_000;
const iso = (m: number) => new Date(min(m)).toISOString();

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
      members: [],
      groupSize: 3,
      itineraryVersion: 1,
      status: 'active',
      escalationLevel: 'green',
      parentGroupId: null,
    },
    itinerary: {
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
    },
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

const checkInAtA = {
  id: 'ci_a',
  checkpointId: 'cp_a',
  timestamp: iso(230),
  membersPresent: 3,
  membersDeclared: 3,
  allPresent: true,
  direction: 'continue' as const,
  batteryPct: 80,
  itineraryVersion: 1,
  deliveryState: 'delivered' as const,
};

describe('trek status formatters', () => {
  it('formats countdowns, overdue badges and durations', () => {
    expect(formatCountdownHM(102)).toBe('01:42');
    expect(formatCountdownHM(-5)).toBe('00:00');
    expect(formatCountdownHM(26 * 60 + 5)).toBe('26:05');
    expect(formatOverdueHM(18)).toBe('+0:18');
    expect(formatOverdueHM(65)).toBe('+1:05');
    expect(formatDurationShort(45)).toBe('45m');
    expect(formatDurationShort(120)).toBe('2h');
    expect(formatDurationShort(135)).toBe('2h 15m');
  });
});

describe('computeDepartureShiftMinutes', () => {
  const at = (h: number, m: number) => new Date(2026, 10, 14, h, m);
  it('is 0 when leaving on time or early', () => {
    expect(computeDepartureShiftMinutes(at(8, 0))).toBe(0);
    expect(computeDepartureShiftMinutes(at(6, 30))).toBe(0);
  });
  it('rounds a late start up to 5 minutes', () => {
    expect(computeDepartureShiftMinutes(at(8, 1))).toBe(5);
    expect(computeDepartureShiftMinutes(at(14, 12))).toBe(375);
  });
});

describe('getTrekProgress', () => {
  it('starts at base with CP A next', () => {
    const p = getTrekProgress(makeTrek());
    expect(p.base?.name).toBe('Syabrubesi');
    expect(p.stops.map((s) => s.label)).toEqual(['CP A', 'CP B', 'CP C']);
    expect(p.lastCompleted).toBeNull();
    expect(p.next?.checkpoint.id).toBe('cp_a');
    expect(p.segmentStartMs).toBe(min(0));
  });

  it('advances after a check-in and restarts the segment clock', () => {
    const p = getTrekProgress(makeTrek({ checkIns: [checkInAtA] }));
    expect(p.lastCompleted?.label).toBe('CP A');
    expect(p.next?.label).toBe('CP B');
    expect(p.completedCount).toBe(1);
    expect(p.segmentStartMs).toBe(min(230));
  });

  it('describes segments for UI copy', () => {
    const p = getTrekProgress(makeTrek());
    expect(formatSegmentLabel(describeSegment(p, null, 'cp_a'))).toBe('Between Base & CP A');
    const ab = describeSegment(p, 'cp_a', 'cp_b');
    expect(formatSegmentLabel(ab)).toBe('Between CP A & CP B');
    expect(`${ab.fromName} → ${ab.toName}`).toBe('Lama Hotel → Langtang Village');
    expect(formatSegmentLabel(describeSegment(p, 'cp_c', null))).toBe('Past CP C');
  });
});

describe('computeTrekStatus — escalation ladder', () => {
  it('is green with a countdown before the ETA', () => {
    const s = computeTrekStatus(makeTrek(), min(138));
    expect(s.level).toBe('green');
    expect(s.reason).toBe('on_schedule');
    expect(s.minutesUntilEta).toBe(102);
    expect(s.ringFraction).toBeCloseTo(138 / 240, 5);
    expect(s.estimatedKmLeft).not.toBeNull();
    expect(s.estimatedKmLeft!).toBeGreaterThan(0);
  });

  it('stays green inside the grace window', () => {
    const s = computeTrekStatus(makeTrek(), min(240 + ESCALATION_RULES.greenGraceMinutes));
    expect(s.level).toBe('green');
    expect(s.overdueMinutes).toBe(ESCALATION_RULES.greenGraceMinutes);
  });

  it('turns yellow when late, orange past the threshold', () => {
    expect(computeTrekStatus(makeTrek(), min(258)).level).toBe('yellow');
    expect(computeTrekStatus(makeTrek(), min(258)).overdueMinutes).toBe(18);
    const orange = computeTrekStatus(makeTrek(), min(287));
    expect(orange.level).toBe('orange');
    expect(orange.reason).toBe('late_transit');
    expect(orange.overdueMinutes).toBe(47);
  });

  it('escalates a late group on low battery straight to orange', () => {
    const s = computeTrekStatus(makeTrek(), min(258), { batteryPct: 18 });
    expect(s.level).toBe('orange');
    expect(s.reason).toBe('low_battery_silence');
    expect(computeTrekStatus(makeTrek(), min(100), { batteryPct: 5 }).level).toBe('green');
  });

  it('holds at yellow for a while after an "I\'m OK" ping', () => {
    const trek = makeTrek({
      statusPings: [{ id: 'p1', timestamp: iso(290), deliveryState: 'delivered' }],
    });
    const held = computeTrekStatus(trek, min(300));
    expect(held.level).toBe('yellow');
    expect(held.reason).toBe('ok_ping_received');
    const expired = computeTrekStatus(trek, min(290 + ESCALATION_RULES.okPingHoldMinutes + 1));
    expect(expired.level).toBe('orange');
  });

  it('ignores an OK ping sent before the ETA was missed', () => {
    const trek = makeTrek({
      statusPings: [{ id: 'p0', timestamp: iso(200), deliveryState: 'delivered' }],
    });
    expect(computeTrekStatus(trek, min(287)).level).toBe('orange');
  });

  it('measures the next ETA after a check-in', () => {
    const s = computeTrekStatus(makeTrek({ checkIns: [checkInAtA] }), min(378));
    expect(s.level).toBe('green');
    expect(s.minutesUntilEta).toBe(102);
    expect(s.segment.toLabel).toBe('CP B');
  });

  it('is red with the SOS segment whenever an SOS is active', () => {
    const trek = makeTrek({
      checkIns: [checkInAtA],
      sos: {
        id: 'sos_1',
        triggeredAt: iso(300),
        fromCheckpointId: 'cp_a',
        toCheckpointId: 'cp_b',
        headcount: 3,
        batteryPct: null,
        deliveryState: 'queued',
      },
    });
    const s = computeTrekStatus(trek, min(301));
    expect(s.level).toBe('red');
    expect(s.reason).toBe('manual_sos');
    expect(formatSegmentLabel(s.segment)).toBe('Between CP A & CP B');
  });

  it('reports all checkpoints done after the last check-in', () => {
    const done = makeTrek({
      checkIns: ['cp_a', 'cp_b', 'cp_c'].map((id, i) => ({
        ...checkInAtA,
        id: `ci_${i}`,
        checkpointId: id,
      })),
    });
    const s = computeTrekStatus(done, min(5000));
    expect(s.level).toBe('green');
    expect(s.reason).toBe('all_checkpoints_done');
    expect(s.progress.next).toBeNull();
  });

  it('ladder lists the four levels in escalation order', () => {
    expect(ESCALATION_LADDER.map((s) => s.level)).toEqual(['green', 'yellow', 'orange', 'red']);
  });
});
