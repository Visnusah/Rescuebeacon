/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import {
  addForecasts,
  forecastLeg,
  legDepartureMs,
  legWindow,
  toLeg,
  windingFactor,
  type ForecastFitness,
  type Leg,
} from '../legForecast';
import cases from './phoneCases.json';

const SYABRUBESI = { lat: 28.16457, lng: 85.34274, elevationM: 1503 };
const LAMA_HOTEL = { lat: 28.16143, lng: 85.43027, elevationM: 2470 };
const LEG: Leg = { km: 12, fromM: 1503, toM: 2470 };
const forecast = (over = {}) =>
  forecastLeg({ leg: LEG, fitness: 'steady', groupSize: 3, ...over });

describe('forecastLeg', () => {
  it('gives the same times as the Python model it was exported from', () => {
    for (const c of cases) {
      const leg = c.legs[c.legs.length - 1]!;
      const earlier = c.earlierMinutes.map((minutes, i) => ({ ...c.legs[i]!, minutes }));
      const f = forecastLeg({ leg, fitness: c.fitness as ForecastFitness, groupSize: c.groupSize, earlier });
      expect(Math.abs(f.expected / c.p50 - 1)).toBeLessThan(0.0005);
    }
  });

  it('orders the times and never checks before the late time', () => {
    for (const nextOnline of [true, false, null]) {
      const f = forecast({ nextOnline });
      expect(f.earliest).toBeLessThan(f.expected);
      expect(f.expected).toBeLessThan(f.latest);
      expect(f.latest).toBeLessThanOrEqual(f.checkAfter);
    }
  });

  it('is slower for casual, bigger and higher groups', () => {
    expect(forecast({ fitness: 'casual' }).expected).toBeGreaterThan(forecast().expected);
    expect(forecast({ fitness: 'fast' }).expected).toBeLessThan(forecast().expected);
    expect(forecast({ groupSize: 10 }).expected).toBeGreaterThan(forecast().expected);
    expect(forecast({ leg: { km: 12, fromM: 4000, toM: 4967 } }).expected).toBeGreaterThan(forecast().expected);
  });

  it('learns the group’s own pace, more with each scan', () => {
    const usual = forecast().expected;
    const slow = { ...LEG, minutes: usual * 1.6 };
    const one = forecast({ earlier: [slow] }).expected;
    const three = forecast({ earlier: [slow, slow, slow] }).expected;
    expect(one).toBeGreaterThan(usual);
    expect(three).toBeGreaterThan(one);
  });

  it('waits longest where the next checkpoint has no internet', () => {
    const at = (nextOnline: boolean | null) => forecast({ nextOnline }).checkAfter;
    expect(at(true)).toBeLessThan(at(null));
    expect(at(null)).toBeLessThan(at(false));
  });
});

describe('trail length', () => {
  it('halves published there-and-back distances and stays within sane limits', () => {
    const line = [SYABRUBESI, LAMA_HOTEL];
    expect(windingFactor(13, line)).toBeCloseTo(1.51, 1);
    expect(windingFactor(26, line)).toBeCloseTo(1.51, 1);
    expect(windingFactor(0, line)).toBe(1.5);
    expect(toLeg(SYABRUBESI, LAMA_HOTEL, 1.5).km).toBeCloseTo(12.9, 1);
  });
});

describe('legDepartureMs', () => {
  const nepal = (day: number, h: number, m = 0) => Date.UTC(2026, 10, day, h, m) - 345 * 60_000;
  it('sets off at once, or the next morning after a night', () => {
    expect(legDepartureMs(nepal(14, 16), false, 345)).toBe(nepal(14, 16));
    expect(legDepartureMs(nepal(14, 16), true, 345)).toBe(nepal(15, 7, 30));
    expect(legDepartureMs(nepal(15, 1), true, 345)).toBe(nepal(15, 7, 30));
    expect(legDepartureMs(nepal(15, 9), true, 345)).toBe(nepal(16, 7, 30));
  });
});

describe('legWindow', () => {
  it('believes a group that planned to take longer, but not one that planned to fly', () => {
    const f = forecast();
    const min = 60_000;
    const plain = legWindow(f, 0, null);
    const relaxed = legWindow(f, 0, (f.expected + 120) * min);
    expect(relaxed.latestMs - plain.latestMs).toBeCloseTo(120 * min, 0);
    expect(relaxed.checkAtMs - plain.checkAtMs).toBeCloseTo(120 * min, 0);
    expect(legWindow(f, 0, 30 * min)).toEqual(plain);
  });
  it('adds legs up for a walk back past several checkpoints', () => {
    const f = forecast();
    const both = addForecasts([f, f]);
    expect(both.expected).toBeCloseTo(f.expected * 2, 5);
    expect(both.checkAfter).toBeGreaterThanOrEqual(both.latest);
  });
});
