import type { Checkpoint, Itinerary, Route } from '../../entities/trek.entity';
import type { ActiveTrek } from '../../entities/trekPlan.entity';
import type { TrekCheckIn } from '../../entities/trekStatus.entity';

/** Shared Langtang fixture for Phase 5 tests (not a test file: no `.test` suffix). */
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

export const T0 = Date.UTC(2026, 10, 14, 2, 15);
export const min = (m: number) => T0 + m * 60_000;
export const iso = (m: number) => new Date(min(m)).toISOString();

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

export function checkIn(checkpointId: string, at: number): TrekCheckIn {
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

export function makeTrek(overrides: Partial<ActiveTrek> = {}): ActiveTrek {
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
