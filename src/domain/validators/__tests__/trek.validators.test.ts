/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Route } from '../../entities/trek.entity';
import {
  createEmptyTrekDraft,
  type DraftGroupMember,
  type TrekDraft,
} from '../../entities/trekPlan.entity';
import {
  checkpointLetter,
  describePlannedStop,
  formatElevation,
  formatEtaOffset12h,
  formatEtaOffset24h,
  formatIsoTime12h,
  formatMinutesOfDay12h,
  formatShortDate,
  splitEtaOffset,
} from '../../formatters/trekTime.formatters';
import {
  generateGroupCode,
  getPlannableCheckpoints,
  isValidGroupCode,
  parseRescueBeaconQr,
  summarizeDraftGroup,
  validateMemberName,
  validatePlannedStops,
  validateStationCode,
  validateTrekDraft,
} from '../trek.validators';

const cp = (
  id: string,
  name: string,
  order: number,
  lat: number,
  lng: number,
  elevationM: number,
  isOvernightStop = false
) => ({
  id,
  name,
  qrCodePayload: `rb:cp:rt_langtang:${id}`,
  lat,
  lng,
  elevationM,
  order,
  isOvernightStop,
  wardViewerUserId: null,
});

/** Deliberately unordered to prove validators sort by `order`. */
const ROUTE: Route = {
  id: 'rt_langtang',
  name: 'Langtang Valley Loop',
  region: 'Rasuwa',
  difficulty: 'challenging',
  totalDistanceKm: 34.2,
  maxElevationM: 3870,
  checkpoints: [
    cp('cp_c', 'Kyanjin Gompa', 3, 28.2117, 85.5627, 3870),
    cp('cp_start', 'Syabrubesi', 0, 28.1606, 85.3446, 1503),
    cp('cp_a', 'Lama Hotel', 1, 28.1626, 85.4298, 2470),
    cp('cp_b', 'Langtang Village', 2, 28.2128, 85.5131, 3430, true),
  ],
};

const LEADER: DraftGroupMember = { id: 'm1', name: 'Aarav Khadka', hasApp: true, status: 'leader' };

function validDraft(): TrekDraft {
  return {
    ...createEmptyTrekDraft('RB-842-K'),
    baseStationId: 'stn_syabrubesi',
    routeId: ROUTE.id,
    members: [LEADER],
    plannedStops: [
      { checkpointId: 'cp_a', etaOffsetMinutes: 690, isOvernightStop: false },
      { checkpointId: 'cp_b', etaOffsetMinutes: 960, isOvernightStop: true },
      { checkpointId: 'cp_c', etaOffsetMinutes: 1440 + 735, isOvernightStop: false },
    ],
  };
}

describe('trekTime.formatters', () => {
  it('splits offsets into trek day and time of day', () => {
    expect(splitEtaOffset(690)).toEqual({ dayNumber: 1, minutesOfDay: 690 });
    expect(splitEtaOffset(1440 + 735)).toEqual({ dayNumber: 2, minutesOfDay: 735 });
    expect(splitEtaOffset(-50)).toEqual({ dayNumber: 1, minutesOfDay: 0 });
    expect(splitEtaOffset(Number.NaN)).toEqual({ dayNumber: 1, minutesOfDay: 0 });
  });

  it('formats 12h and 24h clock strings matching the Build Plan design', () => {
    expect(formatEtaOffset12h(690)).toBe('11:30 AM');
    expect(formatEtaOffset12h(960)).toBe('04:00 PM');
    expect(formatEtaOffset12h(1440 + 735)).toBe('12:15 PM');
    expect(formatMinutesOfDay12h(0)).toBe('12:00 AM');
    expect(formatEtaOffset24h(690)).toBe('11:30');
    expect(formatIsoTime12h(new Date(2026, 11, 21, 16, 5).toISOString())).toBe('04:05 PM');
    expect(formatIsoTime12h('not-a-date')).toBe('—');
    expect(formatShortDate(new Date(2026, 10, 14, 9).toISOString())).toBe('Nov 14');
  });

  it('labels checkpoints, stops and elevations', () => {
    expect(checkpointLetter(0)).toBe('A');
    expect(checkpointLetter(2)).toBe('C');
    expect(checkpointLetter(-1)).toBe('?');
    expect(describePlannedStop({ offsetMinutes: 690, isOvernightStop: false, isFinal: false })).toBe(
      'Day 1 stop'
    );
    expect(describePlannedStop({ offsetMinutes: 2175, isOvernightStop: false, isFinal: true })).toBe(
      'Day 2 turnaround'
    );
    expect(formatElevation(3870)).toBe('3,870 m');
  });
});

describe('trek.validators — QR & codes', () => {
  it('parses base, checkpoint and group QR payloads', () => {
    expect(parseRescueBeaconQr('rb:base:stn_syabrubesi')).toEqual({
      kind: 'base',
      stationId: 'stn_syabrubesi',
    });
    expect(parseRescueBeaconQr(' RB:CP:rt_langtang:cp_a ')).toEqual({
      kind: 'checkpoint',
      routeId: 'rt_langtang',
      checkpointId: 'cp_a',
    });
    expect(parseRescueBeaconQr('rb:grp:rb-842-k')).toEqual({ kind: 'group', groupCode: 'RB-842-K' });
  });

  it('rejects foreign or malformed QR payloads', () => {
    expect(parseRescueBeaconQr('https://example.com')).toBeNull();
    expect(parseRescueBeaconQr('rb:base:')).toBeNull();
    expect(parseRescueBeaconQr('rb:base:has space')).toBeNull();
    expect(parseRescueBeaconQr('rb:cp:only_route')).toBeNull();
    expect(parseRescueBeaconQr('rb:grp:RB-842-O')).toBeNull();
  });

  it('validates manual station codes', () => {
    expect(validateStationCode(' syb-01 ')).toBeNull();
    expect(validateStationCode('')).not.toBeNull();
    expect(validateStationCode('SYB01')).not.toBeNull();
  });

  it('generates deterministic, valid group codes', () => {
    const seq = [0.824, 0.4];
    let i = 0;
    const code = generateGroupCode(() => seq[i++ % seq.length] ?? 0);
    expect(code).toBe('RB-841-K');
    expect(isValidGroupCode(code)).toBe(true);
    expect(isValidGroupCode(generateGroupCode(() => 1))).toBe(true);
    expect(isValidGroupCode(generateGroupCode())).toBe(true);
  });
});

describe('trek.validators — group', () => {
  it('validates member names', () => {
    expect(validateMemberName('Tenzin Sherpa', [LEADER])).toBeNull();
    expect(validateMemberName(' ', [LEADER])).not.toBeNull();
    expect(validateMemberName('aarav  khadka', [LEADER])).toBe('That hiker is already in your group.');
  });

  it('summarizes group size with unverified count', () => {
    const members: DraftGroupMember[] = [
      LEADER,
      { id: 'm2', name: 'Maya Rai', hasApp: true, status: 'joined' },
      { id: 'm3', name: 'Tenzin Sherpa', hasApp: false, status: 'unverified' },
    ];
    expect(summarizeDraftGroup(members, false).label).toBe('3 hikers (1 unverified)');
    expect(summarizeDraftGroup(members, true)).toEqual({ total: 1, unverified: 0, label: 'Solo' });
    expect(summarizeDraftGroup([], false).label).toBe('No hikers');
  });
});

describe('trek.validators — plan & draft', () => {
  it('excludes the trailhead from plannable checkpoints, in order', () => {
    expect(getPlannableCheckpoints(ROUTE).map((c) => c.id)).toEqual(['cp_a', 'cp_b', 'cp_c']);
  });

  it('accepts a strictly increasing plan', () => {
    expect(validatePlannedStops(validDraft().plannedStops, ROUTE)).toEqual([]);
  });

  it('flags out-of-order ETAs and missing checkpoints', () => {
    const draft = validDraft();
    const outOfOrder = draft.plannedStops.map((s) =>
      s.checkpointId === 'cp_b' ? { ...s, etaOffsetMinutes: 600 } : s
    );
    expect(validatePlannedStops(outOfOrder, ROUTE).some((i) => i.checkpointId === 'cp_b')).toBe(true);
    expect(validatePlannedStops(draft.plannedStops.slice(0, 2), ROUTE).length).toBeGreaterThan(0);
  });

  it('validates the whole draft before start', () => {
    expect(validateTrekDraft(validDraft(), ROUTE)).toEqual([]);
    expect(validateTrekDraft({ ...validDraft(), baseStationId: null }, ROUTE).length).toBe(1);
    expect(validateTrekDraft({ ...validDraft(), members: [] }, ROUTE)[0]?.message).toBe(
      'A group leader is required.'
    );
    expect(validateTrekDraft(validDraft(), null)[0]?.message).toBe('Choose a route.');
  });
});
