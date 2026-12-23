/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Checkpoint, Route } from '../../entities/trek.entity';
import { createEmptyTrekDraft, type TrekDraft } from '../../entities/trekPlan.entity';
import { validatePlannedStops } from '../../validators/trek.validators';
import {
  arrivalRanges,
  buildElevationProfile,
  buildGroupFromDraft,
  buildItineraryV1,
  buildSuggestedPlan,
  shiftDeparture,
  shiftPlannedStop,
  toggleOvernightStop,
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

describe('trekPlan.builder — arrival ranges', () => {
  const plan = buildSuggestedPlan(ROUTE, 'steady', {}, 3);

  it('puts every suggested ETA inside its own range', () => {
    const ranges = arrivalRanges(ROUTE, plan, 'steady', 3);
    for (const stop of plan) {
      const r = ranges[stop.checkpointId]!;
      expect(stop.etaOffsetMinutes).toBeGreaterThan(r.from);
      expect(stop.etaOffsetMinutes).toBeLessThan(r.to);
      expect(r.tooFast).toBe(false);
    }
  });

  it('points out arrivals after dark', () => {
    const at = (offset: number) =>
      arrivalRanges(ROUTE, [{ ...plan[0]!, etaOffsetMinutes: offset }], 'steady').cp_a?.afterDark;
    expect(at(17 * 60)).toBe(false);
    expect(at(21 * 60)).toBe(true);
    expect(at(1440 + 60)).toBe(true);
  });

  it('flags an ETA hardly any group manages, and moves with a slower plan', () => {
    const rushed = arrivalRanges(ROUTE, shiftPlannedStop(plan, 'cp_a', -180), 'steady', 3);
    expect(rushed.cp_a?.tooFast).toBe(true);
    const usual = arrivalRanges(ROUTE, plan, 'steady', 3).cp_a!;
    const relaxed = arrivalRanges(ROUTE, shiftPlannedStop(plan, 'cp_a', 120), 'steady', 3).cp_a!;
    expect(relaxed.to - usual.to).toBeGreaterThan(100);
  });
});

describe('trekPlan.builder — suggested plan', () => {
  it('produces one valid, increasing stop per checkpoint after the trailhead', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady');
    expect(plan.map((s) => s.checkpointId)).toEqual(['cp_a', 'cp_b', 'cp_c']);
    expect(validatePlannedStops(plan, ROUTE)).toEqual([]);
  });

  it('plans more time for a casual group than a fast one', () => {
    const first = (fitness: 'casual' | 'steady' | 'fast') =>
      buildSuggestedPlan(ROUTE, fitness)[0]!.etaOffsetMinutes;
    expect(first('casual')).toBeGreaterThan(first('steady'));
    expect(first('steady')).toBeGreaterThan(first('fast'));
    expect(first('steady') % 15).toBe(0);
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
    const withNight = buildSuggestedPlan(ROUTE, 'steady');
    expect(plan[2]!.etaOffsetMinutes).toBeLessThan(withNight[2]!.etaOffsetMinutes);
  });

  it('moves the later stops to the next morning when a night is added, and back when removed', () => {
    const plan = shiftPlannedStop(buildSuggestedPlan(ROUTE, 'steady', { cp_a: false }), 'cp_b', 45);
    const withNight = toggleOvernightStop(plan, 'cp_a');
    expect(withNight[0]).toEqual({ ...plan[0]!, isOvernightStop: true });
    // The walk to B keeps its length, with the 45 minutes added by hand, but starts at 07:30.
    const walk = plan[1]!.etaOffsetMinutes - plan[0]!.etaOffsetMinutes;
    expect(withNight[1]!.etaOffsetMinutes).toBe(24 * 60 + 7 * 60 + 30 + walk);
    expect(validatePlannedStops(withNight, ROUTE)).toEqual([]);
    expect(arrivalRanges(ROUTE, withNight, 'steady').cp_b!.tooFast).toBe(false);
    expect(toggleOvernightStop(withNight, 'cp_a')).toEqual(plan);
  });

  it('a late start moves the first day only: after a night the group leaves at 07:30 anyway', () => {
    const plan = buildSuggestedPlan(ROUTE, 'steady', { cp_a: true, cp_b: false });
    const late = shiftDeparture(plan, 300);
    expect(late.map((s, i) => s.etaOffsetMinutes - plan[i]!.etaOffsetMinutes)).toEqual([300, 0, 0]);

    const noNights = plan.map((s) => ({ ...s, isOvernightStop: false }));
    expect(shiftDeparture(noNights, 300).map((s, i) => s.etaOffsetMinutes - plan[i]!.etaOffsetMinutes)).toEqual([300, 300, 300]);
    expect(shiftDeparture(plan, 0)).toEqual(plan);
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
