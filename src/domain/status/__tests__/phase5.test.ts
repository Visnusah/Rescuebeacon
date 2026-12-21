/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { TrekSplit } from '../../entities/trekStatus.entity';
import { formatIsoTime24h } from '../../formatters/trekTime.formatters';
import { buildActivityLog, countPendingDelivery, filterActivity } from '../trekActivity';
import {
  buildPastTrekSummary,
  buildShareSummary,
  describeCompletion,
  formatTrekDuration,
} from '../trekCompletion';
import {
  describeMember,
  getScannerMemberId,
  getSelfMemberId,
  lastSeenTogether,
  memberBadge,
  memberInitials,
  totalHikers,
  validateScannerHandoff,
} from '../trekGroup';
import { checkIn, iso, makeTrek, min } from './trekFixture';

const SPLIT: TrekSplit = {
  id: 'spl_1',
  childGroupId: 'grp_1_b',
  atCheckpointId: 'cp_b',
  createdAt: iso(470),
  memberIds: ['m4'],
  memberNames: ['Pema Lama'],
  hasScannerPhone: false,
};

describe('trekGroup', () => {
  it('builds initials', () => {
    expect(memberInitials('Aarav Khadka')).toBe('AK');
    expect(memberInitials('maya')).toBe('MA');
    expect(memberInitials('Tenzin Norgay Sherpa')).toBe('TS');
    expect(memberInitials('   ')).toBe('?');
  });

  it('defaults the scanner to the leader and honours a hand-off', () => {
    expect(getScannerMemberId(makeTrek())).toBe('m1');
    expect(getScannerMemberId(makeTrek({ scannerMemberId: 'm2' }))).toBe('m2');
    // A scanner who is no longer in the group falls back to the leader.
    expect(getScannerMemberId(makeTrek({ scannerMemberId: 'gone' }))).toBe('m1');
  });

  it('finds the member using this phone', () => {
    const trek = makeTrek();
    const members = trek.group.members.map((m) =>
      m.id === 'm1' ? { ...m, memberUserId: 'usr_1' } : m
    );
    expect(getSelfMemberId({ ...trek, group: { ...trek.group, members } })).toBe('m1');
    expect(getSelfMemberId(trek)).toBeNull();
  });

  it('only hands the scanner to another member with the app', () => {
    const { members } = makeTrek().group;
    expect(validateScannerHandoff(members, 'm1', 'm2')).toBeNull();
    expect(validateScannerHandoff(members, 'm1', 'm1')).toContain('already');
    expect(validateScannerHandoff(members, 'm1', 'm3')).toContain('doesn’t have the app');
    expect(validateScannerHandoff(members, 'm1', 'nope')).toContain('no longer');
  });

  it('labels members without inventing battery levels', () => {
    const [leader, maya, tenzin] = makeTrek().group.members;
    expect(memberBadge(leader!)).toBe('leader');
    expect(memberBadge(maya!)).toBe('member');
    expect(memberBadge(tenzin!)).toBe('unverified');
    expect(describeMember(leader!, { isSelf: true, isScanner: true, batteryPct: 74 })).toBe(
      'App installed · 74% battery · Scanner'
    );
    expect(describeMember(maya!, { isSelf: false, isScanner: false, batteryPct: 74 })).toBe(
      'App installed'
    );
    expect(describeMember(tenzin!, { isSelf: false, isScanner: false, batteryPct: null })).toBe(
      'Added without app'
    );
  });

  it('counts split-off hikers in the total', () => {
    expect(totalHikers(makeTrek())).toBe(3);
    expect(totalHikers(makeTrek({ splits: [SPLIT] }))).toBe(4);
  });

  it('reports the last check-in where everyone was present', () => {
    expect(lastSeenTogether(makeTrek()).label).toBe('Base');
    const partial = { ...checkIn('cp_b', 470), membersPresent: 2, allPresent: false };
    const seen = lastSeenTogether(makeTrek({ checkIns: [checkIn('cp_a', 230), partial] }));
    expect(seen).toEqual({ label: 'CP A', name: 'Lama Hotel', timestamp: iso(230) });
  });
});

describe('trekActivity', () => {
  it('lists records newest first with their delivery state', () => {
    const queued = { ...checkIn('cp_b', 470), deliveryState: 'queued' as const };
    const log = buildActivityLog(makeTrek({ checkIns: [checkIn('cp_a', 230), queued] }));
    expect(log.map((e) => e.title)).toEqual([
      'CP B · Langtang Village',
      'CP A · Lama Hotel',
      'Base · Plan v1 started',
    ]);
    expect(log[0]!.detail).toBe(`${formatIsoTime24h(iso(470))} · Continue · 3 hikers`);
    expect(log[0]!.deliveryState).toBe('queued');
    expect(log[2]!.detail).toContain('Syabrubesi Trailhead · 3 hikers');
    expect(countPendingDelivery(log)).toBe(1);
  });

  it('adds plan, return, split, OK and SOS rows in the right categories', () => {
    const trek = makeTrek({
      checkIns: [
        checkIn('cp_a', 230),
        {
          ...checkIn('cp_b', 470),
          direction: 'turn_back',
          itineraryVersion: 2,
          membersPresent: 2,
          membersDeclared: 3,
          allPresent: false,
        },
      ],
      returnTrip: { fromCheckpointId: 'cp_b', departedAt: iso(470), etaISO: iso(800) },
      splits: [SPLIT],
      statusPings: [{ id: 'ping_1', timestamp: iso(300), deliveryState: 'delivered' }],
      sos: {
        id: 'sos_1',
        triggeredAt: iso(600),
        fromCheckpointId: 'cp_b',
        toCheckpointId: null,
        headcount: 2,
        batteryPct: 18,
        deliveryState: 'queued',
      },
    });
    const log = buildActivityLog(trek);
    const kinds = log.map((e) => e.kind);
    expect(kinds[0]).toBe('sos');
    expect(kinds).toContain('plan_revised');
    expect(kinds).toContain('return_plan');
    expect(log.find((e) => e.id === 'ci_cp_b')!.detail).toContain('Turn back · 2 of 3 hikers');
    expect(log.find((e) => e.kind === 'sos')!.detail).toContain('2 hikers · 18% battery');
    const kindsIn = (f: 'alerts' | 'plans') =>
      filterActivity(log, f)
        .map((e): string => e.kind)
        .sort();
    expect(kindsIn('alerts')).toEqual(['ok_ping', 'sos', 'split']);
    expect(kindsIn('plans')).toEqual(['plan_revised', 'return_plan', 'trek_started']);
    expect(filterActivity(log, 'checkins')).toHaveLength(2);
    expect(filterActivity(log, 'all')).toHaveLength(log.length);
  });
});

describe('trekCompletion', () => {
  it('formats durations like the design', () => {
    expect(formatTrekDuration(45 * 60_000)).toBe('45m');
    expect(formatTrekDuration((14 * 60 + 20) * 60_000)).toBe('14h 20m');
    expect(formatTrekDuration((2 * 1440 + 14 * 60 + 20) * 60_000)).toBe('2 days · 14h 20m');
    expect(formatTrekDuration(1440 * 60_000)).toBe('1 day');
    expect(formatTrekDuration(-5)).toBe('0m');
  });

  it('summarises a full trek closed at base with everyone safe', () => {
    const trek = makeTrek({
      checkIns: [checkIn('cp_a', 230), checkIn('cp_b', 470), checkIn('cp_c', 1490)],
    });
    const summary = buildPastTrekSummary(trek, {
      endedAt: new Date(min(1600)),
      membersBack: 3,
      closedVia: 'base_qr',
    });
    expect(summary.status).toBe('closed');
    expect(summary.checkpointsScanned).toBe(3);
    expect(summary.checkpointsPlanned).toBe(3);
    expect(summary.allSafe).toBe(true);
    expect(summary.durationDays).toBe(2);
    expect(describeCompletion(summary)).toEqual([
      { label: 'Duration', value: '1 day · 2h 40m' },
      { label: 'Checkpoints', value: '3 of 3 scanned' },
      { label: 'Group size', value: '3 hikers · All safe' },
    ]);
  });

  it('marks early returns, missing hikers and uncounted closes', () => {
    const trek = makeTrek({
      checkIns: [{ ...checkIn('cp_a', 230), direction: 'turn_back' }],
      returnTrip: { fromCheckpointId: 'cp_a', departedAt: iso(230), etaISO: iso(400) },
      splits: [SPLIT],
    });
    const missing = buildPastTrekSummary(trek, {
      endedAt: new Date(min(420)),
      membersBack: 3,
      closedVia: 'base_qr',
    });
    expect(missing.status).toBe('returned_early');
    expect(missing.hikerCount).toBe(4);
    expect(missing.allSafe).toBe(false);
    expect(describeCompletion(missing)[2]!.value).toBe('4 hikers · 3 of 4 back');

    const uncounted = buildPastTrekSummary(trek, {
      endedAt: new Date(min(420)),
      membersBack: null,
      closedVia: 'manual',
    });
    expect(uncounted.allSafe).toBeNull();
    expect(describeCompletion(uncounted)[2]!.value).toBe('4 hikers · Not counted');
  });

  it('is not all safe while an SOS is open', () => {
    const trek = makeTrek({
      sos: {
        id: 's',
        triggeredAt: iso(100),
        fromCheckpointId: null,
        toCheckpointId: 'cp_a',
        headcount: 3,
        batteryPct: null,
        deliveryState: 'delivered',
      },
    });
    const s = buildPastTrekSummary(trek, {
      endedAt: new Date(min(200)),
      membersBack: 3,
      closedVia: 'base_qr',
    });
    expect(s.allSafe).toBe(false);
  });

  it('shares a summary without member names', () => {
    const trek = makeTrek({ checkIns: [checkIn('cp_a', 230)] });
    const text = buildShareSummary(
      buildPastTrekSummary(trek, {
        endedAt: new Date(min(300)),
        membersBack: 3,
        closedVia: 'base_qr',
      })
    );
    expect(text).toContain('RescueBeacon · Langtang Valley Loop');
    expect(text).toContain('Returned early');
    expect(text).toContain('Checkpoints: 1 of 3 scanned');
    expect(text).not.toContain('Maya');
  });

  it('keeps legacy history entries readable', () => {
    const rows = describeCompletion({
      id: 'old',
      routeId: 'rt',
      routeName: 'Old trek',
      startedAt: iso(0),
      endedAt: iso(60),
      durationDays: 1,
      hikerCount: 2,
      status: 'closed',
    });
    expect(rows.map((r) => r.label)).toEqual(['Duration', 'Group size']);
    expect(rows[1]!.value).toBe('2 hikers · Not counted');
  });
});
