/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Checkpoint, Route } from '../../entities/trek.entity';
import { createEmptyTrekDraft, type TrekDraft } from '../../entities/trekPlan.entity';
import { validatePlannedStops } from '../../validators/trek.validators';
import {
  buildElevationProfile,
  buildGroupFromDraft,
  buildItineraryV1,
  buildSuggestedPlan,
  estimateSegmentMinutes,
  haversineKm,
  shiftPlannedStop,
} from '../trekPlan.builder';

const cp = (
  id: string,
  name: string,
  order: number,
  lat: number,
  lng: number,
  elevationM: number,
  isOvernightStop = false
): Checkpoint => ({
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

const START = cp('cp_start', 'Syabrubesi', 0, 28.1606, 85.3446, 1503);
const CP_A = cp('cp_a', 'Lama Hotel', 1, 28.1626, 85.4298, 2470);

const ROUTE: Route = {
  id: 'rt_langtang',
  name: 'Langtang Valley Loop',
  region: 'Rasuwa',
  difficulty: 'challenging',
  totalDistanceKm: 34.2,
  maxElevationM: 3870,
  checkpoints: [
    START,
    CP_A,
    cp('cp_b', 'Langtang Village', 2, 28.2128, 85.5131, 3430, true),
    cp('cp_c', 'Kyanjin Gompa', 3, 28.2117, 85.5627, 3870),
  ],
};

function draftWithPlan(): TrekDraft {
  return {
    ...createEmptyTrekDraft('RB-842-K'),
    baseStationId: 'stn_syabrubesi',
    routeId: ROUTE.id,
    plannedStops: buildSuggestedPlan(ROUTE, 'steady'),
    members: [
      { id: 'm1', name: 'Aarav Khadka', hasApp: true, status: 'leader', memberUserId: 'usr_demo_aarav' },
      { id: 'm2', name: 'Maya Rai', hasApp: true, status: 'joined' },
      { id: 'm3', name: 'Tenzin Sherpa', hasApp: false, status: 'unverified' },
    ],
  };
}

describe('trekPlan.builder — estimates', () => {
  it('computes haversine distance in km', () => {
    const km = haversineKm(START, CP_A);
    expect(km).toBeGreaterThan(8);
    expect(km).toBeLessThan(9);
    expect(haversineKm(START, START)).toBe(0);
  });

  it('scales segment time by declared fitness (slowest member)', () => {
    const casual = estimateSegmentMinutes(START, CP_A, 'casual');
    const steady = estimateSegmentMinutes(START, CP_A, 'steady');
    const fast = estimateSegmentMinutes(START, CP_A, 'fast');
    expect(casual).toBeGreaterThan(steady);
    expect(steady).toBeGreaterThan(fast);
    expect(steady % 15).toBe(0);
    expect(estimateSegmentMinutes(START, START, 'fast')).toBe(15);
  });
});

describe('trekPlan.builder — suggested plan', () => {
  it('produces one valid, increasing stop per checkpoint after the trailhead', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady');
    expect(plan.map((s) => s.checkpointId)).toEqual(['cp_a', 'cp_b', 'cp_c']);
    expect(validatePlannedStops(plan, ROUTE)).toEqual([]);
  });

  it('pushes the leg after an overnight stop to the next morning (07:30 departure)', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady');
    expect(plan[1]?.isOvernightStop).toBe(true);
    expect(plan[2]?.etaOffsetMinutes ?? 0).toBeGreaterThan(1440 + 450);
    expect(plan[2]?.isOvernightStop).toBe(false);
  });

  it('honours overnight overrides and never marks the final checkpoint overnight', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady', { cp_b: false, cp_c: true });
    expect(plan[1]?.isOvernightStop).toBe(false);
    expect(plan[2]?.isOvernightStop).toBe(false);
    expect(plan[2]?.etaOffsetMinutes ?? Infinity).toBeLessThan(1440);
  });

  it('returns an empty plan for a route with only a trailhead', () => {
    expect(buildSuggestedPlan({ ...ROUTE, checkpoints: [START] }, 'steady')).toEqual([]);
  });

  it('shifts a single stop immutably and clamps at zero', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady');
    const shifted = shiftPlannedStop(plan, 'cp_a', 15);
    expect(shifted[0]?.etaOffsetMinutes).toBe((plan[0]?.etaOffsetMinutes ?? 0) + 15);
    expect(shifted[1]).toEqual(plan[1]);
    expect(plan[0]?.etaOffsetMinutes).not.toBe(shifted[0]?.etaOffsetMinutes);
    expect(shiftPlannedStop(plan, 'cp_a', -100000)[0]?.etaOffsetMinutes).toBe(0);
  });
});

describe('trekPlan.builder — group & itinerary', () => {
  it('builds a green, active group with leader & verification flags', () => {
    const group = buildGroupFromDraft({
      draft: draftWithPlan(),
      groupId: 'grp_1',
      leaderUserId: 'usr_demo_aarav',
    });
    expect(group.groupSize).toBe(3);
    expect(group.status).toBe('active');
    expect(group.escalationLevel).toBe('green');
    expect(group.itineraryVersion).toBe(1);
    expect(group.members[0]).toMatchObject({ role: 'leader', memberUserId: 'usr_demo_aarav' });
    expect(group.members[2]?.verifiedAtLastScan).toBe(false);
  });

  it('keeps only the leader when trekking solo', () => {
    const group = buildGroupFromDraft({
      draft: { ...draftWithPlan(), isSolo: true },
      groupId: 'grp_1',
      leaderUserId: 'usr_demo_aarav',
    });
    expect(group.groupSize).toBe(1);
    expect(group.members[0]?.role).toBe('leader');
  });

  it('creates itinerary Plan v1 with ETAs anchored to local midnight of day 1', () => {
    const start = new Date(2026, 11, 21, 7, 45);
    const draft = draftWithPlan();
    const itinerary = buildItineraryV1({
      draft,
      itineraryId: 'itn_1',
      groupId: 'grp_1',
      startDate: start,
    });
    expect(itinerary.version).toBe(1);
    expect(itinerary.supersedesVersion).toBeNull();
    expect(itinerary.plannedCheckpoints).toHaveLength(3);

    const expected = new Date(2026, 11, 21, 0, 0);
    expected.setMinutes(draft.plannedStops[0]?.etaOffsetMinutes ?? 0);
    expect(new Date(itinerary.plannedCheckpoints[0]?.etaISO ?? '').getTime()).toBe(
      expected.getTime()
    );
  });

  it('normalizes an elevation profile to 0..1', () => {
    const profile = buildElevationProfile(ROUTE);
    expect(profile[0]).toBe(0);
    expect(profile[3]).toBe(1);
    expect(buildElevationProfile({ ...ROUTE, checkpoints: [] })).toEqual([]);
  });
});
