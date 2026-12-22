import type { BaseStation, Checkpoint, PastTrekSummary, Route } from '../../domain/entities';

/**
 * Demo trail data for Expo Go / offline QA.
 * Coordinates & elevations approximate the real teahouse stops (WGS84, metres).
 * Checkpoint QR payloads follow `rb:cp:<routeId>:<checkpointId>`; base QR `rb:base:<stationId>`.
 */

function checkpoint(
  routeId: string,
  id: string,
  name: string,
  order: number,
  lat: number,
  lng: number,
  elevationM: number,
  isOvernightStop = false
): Checkpoint {
  return {
    id,
    name,
    qrCodePayload: `rb:cp:${routeId}:${id}`,
    lat,
    lng,
    elevationM,
    order,
    isOvernightStop,
    wardViewerUserId: null,
  };
}

const LANGTANG = 'rt_langtang_valley';
const GOSAINKUNDA = 'rt_gosainkunda_pass';
const MARDI = 'rt_mardi_himal';

export const DEMO_ROUTES: readonly Route[] = [
  {
    id: LANGTANG,
    name: 'Langtang Valley Loop',
    region: 'Rasuwa · Langtang National Park',
    difficulty: 'challenging',
    totalDistanceKm: 34.2,
    maxElevationM: 3870,
    checkpoints: [
      checkpoint(LANGTANG, 'cp_syabrubesi', 'Syabrubesi Trailhead', 0, 28.16457, 85.34274, 1503),
      checkpoint(LANGTANG, 'cp_lama_hotel', 'Lama Hotel', 1, 28.16143, 85.43027, 2470),
      checkpoint(LANGTANG, 'cp_langtang_village', 'Langtang Village', 2, 28.21576, 85.50898, 3430, true),
      checkpoint(LANGTANG, 'cp_kyanjin_gompa', 'Kyanjin Gompa', 3, 28.21239, 85.56659, 3870),
    ],
  },
  {
    id: GOSAINKUNDA,
    name: 'Gosainkunda High Pass',
    region: 'Rasuwa · Langtang National Park',
    difficulty: 'alpine',
    totalDistanceKm: 41.8,
    maxElevationM: 4610,
    checkpoints: [
      checkpoint(GOSAINKUNDA, 'cp_syabrubesi', 'Syabrubesi Trailhead', 0, 28.16457, 85.34274, 1503),
      checkpoint(GOSAINKUNDA, 'cp_thulo_syabru', 'Thulo Syabru', 1, 28.14304, 85.36069, 2230),
      checkpoint(GOSAINKUNDA, 'cp_sing_gompa', 'Sing Gompa', 2, 28.11087, 85.34016, 3300, true),
      checkpoint(GOSAINKUNDA, 'cp_gosainkunda_lake', 'Gosainkunda Lake', 3, 28.08254, 85.4138, 4380),
      checkpoint(GOSAINKUNDA, 'cp_laurebina_pass', 'Laurebina La Pass', 4, 28.07153, 85.4287, 4610),
    ],
  },
  {
    id: MARDI,
    name: 'Mardi Himal Ridge',
    region: 'Kaski · Annapurna Conservation Area',
    difficulty: 'challenging',
    totalDistanceKm: 29.6,
    maxElevationM: 4500,
    checkpoints: [
      checkpoint(MARDI, 'cp_kande', 'Kande Trailhead', 0, 28.29265, 83.8233, 1770),
      checkpoint(MARDI, 'cp_forest_camp', 'Forest Camp', 1, 28.38355, 83.84321, 2440),
      checkpoint(MARDI, 'cp_high_camp', 'High Camp', 2, 28.43349, 83.86776, 3540, true),
      checkpoint(MARDI, 'cp_mardi_base_camp', 'Mardi Himal Base Camp', 3, 28.46409, 83.90148, 4500),
    ],
  },
];

export const DEMO_BASE_STATIONS: readonly BaseStation[] = [
  {
    id: 'stn_syabrubesi',
    name: 'Syabrubesi Base Station',
    region: 'Rasuwa · Langtang National Park',
    qrCodePayload: 'rb:base:stn_syabrubesi',
    manualCode: 'SYB-01',
    elevationM: 1503,
    routeIds: [LANGTANG, GOSAINKUNDA],
  },
  {
    id: 'stn_kande',
    name: 'Kande Base Station',
    region: 'Kaski · Annapurna Conservation Area',
    qrCodePayload: 'rb:base:stn_kande',
    manualCode: 'KND-01',
    elevationM: 1770,
    routeIds: [MARDI],
  },
];

/** The base QR used by the simulator / denied-camera "demo scan" fallback. */
export const DEMO_DEFAULT_BASE_PAYLOAD = 'rb:base:stn_syabrubesi';

export const DEMO_SEEDED_USER_ID = 'usr_demo_aarav';

/** Past treks shown on the Trip tab for the seeded demo traveler only. */
export function createSeedPastTreks(): PastTrekSummary[] {
  return [
    {
      id: 'trk_seed_langtang_2026',
      routeId: LANGTANG,
      routeName: 'Langtang Valley Loop',
      startedAt: '2026-11-14T02:15:00.000Z',
      endedAt: '2026-11-16T10:40:00.000Z',
      durationDays: 3,
      hikerCount: 4,
      status: 'closed',
    },
    {
      id: 'trk_seed_mardi_2026',
      routeId: MARDI,
      routeName: 'Mardi Himal Ridge',
      startedAt: '2026-10-02T01:30:00.000Z',
      endedAt: '2026-10-03T11:05:00.000Z',
      durationDays: 2,
      hikerCount: 1,
      status: 'closed',
    },
  ];
}
