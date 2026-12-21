import type { GroupMember } from '../entities/trek.entity';
import type { ActiveTrek } from '../entities/trekPlan.entity';
import { getTrekProgress } from './trekStatus';

/**
 * Phase 5 — Group tab (pure): who is in the group, who holds the scanner phone,
 * and when everyone was last verified together.
 */

/** "Aarav Khadka" → "AK", "maya" → "MA". */
export function memberInitials(name: string): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first || !last) return '?';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

/** The member whose phone scans checkpoints: the explicit holder, else the leader. */
export function getScannerMemberId(
  trek: Pick<ActiveTrek, 'group' | 'scannerMemberId'>
): string | null {
  const members = trek.group.members;
  if (trek.scannerMemberId && members.some((m) => m.id === trek.scannerMemberId)) {
    return trek.scannerMemberId;
  }
  return members.find((m) => m.role === 'leader')?.id ?? members[0]?.id ?? null;
}

/** The member using this phone (matched by user id), if they are still in the group. */
export function getSelfMemberId(trek: Pick<ActiveTrek, 'group' | 'userId'>): string | null {
  return trek.group.members.find((m) => m.memberUserId === trek.userId)?.id ?? null;
}

/** Null when the hand-off is allowed, otherwise the reason it isn't. */
export function validateScannerHandoff(
  members: readonly GroupMember[],
  currentScannerId: string | null,
  targetId: string
): string | null {
  const target = members.find((m) => m.id === targetId);
  if (!target) return 'That hiker is no longer in the group.';
  if (target.id === currentScannerId) return `${target.name} already has the scanner role.`;
  if (!target.hasApp) return `${target.name} doesn’t have the app, so they can’t scan.`;
  return null;
}

export type MemberBadge = 'leader' | 'member' | 'unverified';

/** Design: Leader (accent) · Member · Unverified (added without the app). */
export function memberBadge(member: Pick<GroupMember, 'role' | 'hasApp'>): MemberBadge {
  if (member.role === 'leader') return 'leader';
  return member.hasApp ? 'member' : 'unverified';
}

/**
 * Second line under a member's name. Battery is only known for this phone, so other
 * members never show a made-up percentage.
 */
export function describeMember(
  member: Pick<GroupMember, 'hasApp' | 'verifiedAtLastScan'>,
  opts: { isSelf: boolean; isScanner: boolean; batteryPct: number | null }
): string {
  const parts: string[] = [member.hasApp ? 'App installed' : 'Added without app'];
  if (opts.isSelf && opts.batteryPct !== null) parts.push(`${Math.round(opts.batteryPct)}% battery`);
  if (opts.isScanner) parts.push('Scanner');
  if (!member.verifiedAtLastScan && member.hasApp) parts.push('Not seen at last scan');
  return parts.join(' · ');
}

/** Everyone who set out: the current group plus every member who split off. */
export function totalHikers(trek: Pick<ActiveTrek, 'group' | 'splits'>): number {
  return trek.group.groupSize + trek.splits.reduce((n, s) => n + s.memberIds.length, 0);
}

export interface LastSeenTogether {
  /** "CP A" or "Base". */
  readonly label: string;
  readonly name: string;
  readonly timestamp: string;
}

/** Latest check-in where the whole group was present, else the start at base. */
export function lastSeenTogether(trek: ActiveTrek): LastSeenTogether {
  const progress = getTrekProgress(trek);
  const stopById = new Map(progress.stops.map((s) => [s.checkpoint.id, s]));
  for (let i = trek.checkIns.length - 1; i >= 0; i -= 1) {
    const c = trek.checkIns[i];
    if (!c || !c.allPresent) continue;
    const stop = stopById.get(c.checkpointId);
    if (stop) return { label: stop.label, name: stop.checkpoint.name, timestamp: c.timestamp };
  }
  return { label: 'Base', name: progress.base?.name ?? 'Base station', timestamp: trek.startedAt };
}
