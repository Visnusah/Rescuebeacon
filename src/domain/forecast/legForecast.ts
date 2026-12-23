import { PHONE_MODEL } from './phoneModel';

/**
 * How long a leg between two checkpoints takes, and when silence becomes worrying.
 *
 * This is the small edition of the transit-time model (apps/ml): one formula fitted to real GPS
 * hikes and simulated Himalayan groups, so it works with no signal. The server uses the full model
 * and falls back to this file. apps/api/src/domain/legForecast.ts must stay an identical copy.
 */

export type ForecastFitness = 'casual' | 'steady' | 'fast';
/** Whether the checkpoint at the end of the leg has internet; null = nobody has said. */
export type Internet = boolean | null;

export interface ForecastPoint {
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number;
}

export interface Leg {
  /** Estimated trail length. */
  readonly km: number;
  readonly fromM: number;
  readonly toM: number;
}

export interface WalkedLeg extends Leg {
  readonly minutes: number;
}

/** Minutes of walking (rests included) after leaving the last checkpoint. */
export interface LegForecast {
  /** One group in ten is faster than this. */
  readonly earliest: number;
  readonly expected: number;
  /** Nine groups in ten have arrived by now. */
  readonly latest: number;
  /** Still no check-in: someone should ask after the group. Never before `latest`. */
  readonly checkAfter: number;
}

export interface LegWindow {
  readonly departureMs: number;
  readonly earliestMs: number;
  readonly expectedMs: number;
  /** After this the group is late. */
  readonly latestMs: number;
  /** After this the office checks on the group. */
  readonly checkAtMs: number;
}

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const EARTH_KM = 6371;
/** Groups leave an overnight stop at 07:30. */
const MORNING_MINUTES = 7 * 60 + 30;

export function straightKm(a: ForecastPoint, b: ForecastPoint): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Trail kilometres per straight-line kilometre. A published distance above 2.2 × the straight line
 * is a there-and-back figure. Real tracks and the Nepal catalogue both centre on 1.5.
 */
export function windingFactor(totalDistanceKm: number, ordered: readonly ForecastPoint[]): number {
  let straight = 0;
  for (let i = 1; i < ordered.length; i += 1) straight += straightKm(ordered[i - 1]!, ordered[i]!);
  if (straight < 0.1 || !(totalDistanceKm > 0)) return 1.5;
  const ratio = totalDistanceKm / straight;
  return Math.min(2, Math.max(1.2, ratio > 2.2 ? ratio / 2 : ratio));
}

export function toLeg(from: ForecastPoint, to: ForecastPoint, winding: number): Leg {
  return { km: straightKm(from, to) * winding, fromM: from.elevationM, toM: to.elevationM };
}

/** ln(minutes) for an average group with no pace history. */
function baseLog(leg: Leg, fitness: ForecastFitness, groupSize: number): number {
  const t = PHONE_MODEL.terms;
  const km = Math.max(0.1, leg.km);
  const net = leg.toM - leg.fromM;
  const up = Math.max(0, net) / km / 100;
  const down = Math.max(0, -net) / km / 100;
  return (
    t.intercept +
    t.log_km * Math.log(km) +
    t.climb * up +
    t.climb_first_100 * Math.min(up, 1) +
    t.drop * down +
    t.drop_over_100 * Math.max(0, down - 1) +
    (t.km_above_1500 * Math.max(0, Math.max(leg.fromM, leg.toM) - 1500)) / 1000 +
    (fitness === 'casual' ? t.casual : fitness === 'fast' ? t.fast : 0) +
    t.log_group * Math.log(Math.max(1, groupSize))
  );
}

function checkAfterFor(expected: number, internet: Internet): number {
  const { walk, online, offline, unknown } = PHONE_MODEL.checkAfter;
  const after: readonly number[] = internet === null ? unknown : internet ? online : offline;
  if (expected <= walk[0]!) return after[0]!;
  for (let i = 1; i < walk.length; i += 1) {
    if (expected <= walk[i]!) {
      const share = (expected - walk[i - 1]!) / (walk[i]! - walk[i - 1]!);
      return after[i - 1]! + (after[i]! - after[i - 1]!) * share;
    }
  }
  return (after[after.length - 1]! / walk[walk.length - 1]!) * expected;
}

/** `earlier` = the legs this group has already walked today or before; its own pace counts more with each. */
export function forecastLeg(p: {
  readonly leg: Leg;
  readonly fitness: ForecastFitness;
  readonly groupSize: number;
  readonly earlier?: readonly WalkedLeg[];
  readonly nextOnline?: Internet;
}): LegForecast {
  const earlier = (p.earlier ?? []).filter((l) => l.minutes > 0);
  let pace = 0;
  for (const l of earlier) pace += Math.log(l.minutes) - baseLog(l, p.fitness, p.groupSize);
  const { paceTrust, paceScans, spread } = PHONE_MODEL;
  // mean × n / (n + k) = sum / (n + k)
  const seen = earlier.length > 0 ? (pace / (earlier.length + paceScans)) * paceTrust : 0;
  const base = Math.exp(baseLog(p.leg, p.fitness, p.groupSize) + seen);
  const expected = base * spread.p50;
  const latest = base * spread.p90;
  return {
    earliest: base * spread.p10,
    expected,
    latest,
    checkAfter: Math.max(latest, checkAfterFor(expected, p.nextOnline ?? null)),
  };
}

/**
 * When a group sets off again. After an overnight stop that is 07:30 the next morning, local time;
 * otherwise straight after the check-in. `utcOffsetMinutes` is +345 in Nepal.
 */
export function legDepartureMs(
  checkedInMs: number,
  overnight: boolean,
  utcOffsetMinutes: number
): number {
  if (!overnight) return checkedInMs;
  const shift = utcOffsetMinutes * MINUTE;
  const midnight = Math.floor((checkedInMs + shift) / DAY) * DAY;
  const morning = midnight + MORNING_MINUTES * MINUTE - shift;
  return morning > checkedInMs ? morning : morning + DAY;
}

/**
 * Turns a forecast into clock times. A group that planned to arrive later than expected (a long
 * lunch, a side trip) is believed: every time moves back by the difference.
 */
export function legWindow(
  forecast: LegForecast,
  departureMs: number,
  plannedEtaMs: number | null
): LegWindow {
  const expectedMs = departureMs + forecast.expected * MINUTE;
  const shift = plannedEtaMs === null ? 0 : Math.max(0, plannedEtaMs - expectedMs);
  return {
    departureMs,
    earliestMs: departureMs + forecast.earliest * MINUTE + shift,
    expectedMs: expectedMs + shift,
    latestMs: departureMs + forecast.latest * MINUTE + shift,
    checkAtMs: departureMs + forecast.checkAfter * MINUTE + shift,
  };
}

/** Walking one leg after another (a turn-back past several checkpoints). */
export function addForecasts(parts: readonly LegForecast[]): LegForecast {
  const sum = (k: keyof LegForecast) => parts.reduce((n, f) => n + f[k], 0);
  const latest = sum('latest');
  const last = parts[parts.length - 1];
  const margin = last ? last.checkAfter - last.latest : 0;
  return { earliest: sum('earliest'), expected: sum('expected'), latest, checkAfter: latest + margin };
}

// ── A trek in progress ────────────────────────────────────────────────────

/** Nepal is UTC+5:45 all year, wherever the phone or the server thinks it is. */
export const TREK_UTC_OFFSET = 345;
/** An "I'm OK" message holds off the check for this long. */
export const OK_PING_HOLD_MINUTES = 30;
/** Longer legs mean a night between checkpoints, which the model has never seen. */
export const LONGEST_LEG_KM = 20;
/** Scans further apart or closer together than walking allows say nothing about a group's pace. */
const WALKING_KMH = [0.3, 12] as const;

export interface TripStop extends ForecastPoint {
  readonly overnight: boolean;
  readonly checkedInMs: number | null;
  readonly plannedMs: number | null;
  readonly online: Internet;
}

export interface Trip {
  readonly startedMs: number;
  /** Every checkpoint of the route in order, for the length of the trail. */
  readonly route: readonly ForecastPoint[];
  readonly totalDistanceKm: number;
  readonly base: ForecastPoint;
  /** The planned stops after the base, in walking order. */
  readonly stops: readonly TripStop[];
  readonly fitness: ForecastFitness;
  readonly groupSize: number;
  /** Set once the group has turned back to the base. */
  readonly back: { readonly departedMs: number; readonly plannedMs: number | null } | null;
}

export interface CurrentLeg {
  /** One leg, or every leg back to the base after turning round. */
  readonly legs: readonly Leg[];
  readonly earlier: readonly WalkedLeg[];
  readonly departureMs: number;
  readonly plannedMs: number | null;
  readonly online: Internet;
}

function walkedLegs(trip: Trip, winding: number): WalkedLeg[] {
  const out: WalkedLeg[] = [];
  let from: { point: ForecastPoint; atMs: number; overnight: boolean } = {
    point: trip.base,
    atMs: trip.startedMs,
    overnight: false,
  };
  let km = 0;
  let previous: ForecastPoint = trip.base;
  for (const stop of trip.stops) {
    km += straightKm(previous, stop) * winding;
    previous = stop;
    if (stop.checkedInMs === null) continue;
    const minutes = (stop.checkedInMs - from.atMs) / MINUTE;
    const kmh = minutes > 0 ? km / (minutes / 60) : Infinity;
    // Nobody knows when a group set off after a night, so that leg can't teach its pace.
    if (!from.overnight && kmh >= WALKING_KMH[0] && kmh <= WALKING_KMH[1]) {
      out.push({ km, fromM: from.point.elevationM, toM: stop.elevationM, minutes });
    }
    from = { point: stop, atMs: stop.checkedInMs, overnight: stop.overnight };
    km = 0;
  }
  return out;
}

/** What the group is walking right now, or null once every checkpoint is behind it. */
export function currentLeg(trip: Trip): CurrentLeg | null {
  const winding = windingFactor(trip.totalDistanceKm, trip.route);
  const earlier = walkedLegs(trip, winding);
  let last = -1;
  trip.stops.forEach((s, i) => {
    if (s.checkedInMs !== null) last = i;
  });
  const at = trip.stops[last];

  if (trip.back) {
    const path = [trip.base, ...trip.stops.slice(0, last + 1)].reverse();
    const legs = path.slice(1).map((to, i) => toLeg(path[i]!, to, winding));
    return {
      legs: legs.length > 0 ? legs : [toLeg(trip.base, trip.base, winding)],
      earlier,
      departureMs: trip.back.departedMs,
      plannedMs: trip.back.plannedMs,
      // The base station is where the trek is closed, and it is staffed.
      online: true,
    };
  }

  const next = trip.stops[last + 1];
  if (!next) return null;
  return {
    legs: [toLeg(at ?? trip.base, next, winding)],
    earlier,
    departureMs: at?.checkedInMs
      ? legDepartureMs(at.checkedInMs, at.overnight, TREK_UTC_OFFSET)
      : trip.startedMs,
    plannedMs: next.plannedMs,
    online: next.online,
  };
}

/** The built-in formula for the current leg. The server tries the full model first. */
export function forecastCurrent(trip: Trip, leg: CurrentLeg): LegForecast {
  return addForecasts(
    leg.legs.map((l) =>
      forecastLeg({
        leg: l,
        fitness: trip.fitness,
        groupSize: trip.groupSize,
        earlier: leg.earlier,
        nextOnline: leg.online,
      })
    )
  );
}

export type LegRating =
  | { readonly level: 'green'; readonly reason: 'on_schedule'; readonly lateMinutes: 0 }
  | {
      readonly level: 'yellow' | 'orange';
      readonly reason: 'late_transit' | 'ok_ping_received';
      readonly lateMinutes: number;
    };

/**
 * green   nine groups in ten would still be walking or just arriving
 * yellow  late, but the message may be on its way, so nobody is called yet
 * orange  late enough that the office should check on the group
 */
export function rateLeg(window: LegWindow, nowMs: number, lastPingMs: number | null): LegRating {
  if (nowMs <= window.latestMs) return { level: 'green', reason: 'on_schedule', lateMinutes: 0 };
  const lateMinutes = Math.floor((nowMs - window.latestMs) / MINUTE);
  const held =
    lastPingMs !== null &&
    lastPingMs >= window.expectedMs &&
    nowMs - lastPingMs <= OK_PING_HOLD_MINUTES * MINUTE;
  if (held) return { level: 'yellow', reason: 'ok_ping_received', lateMinutes };
  return { level: nowMs >= window.checkAtMs ? 'orange' : 'yellow', reason: 'late_transit', lateMinutes };
}
