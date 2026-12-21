import type { Route } from '../entities/trek.entity';
import type {
  DraftGroupMember,
  DraftPlannedStop,
  TrekDraft,
} from '../entities/trekPlan.entity';
import { MINUTES_PER_DAY } from '../formatters/trekTime.formatters';

/**
 * Pure validators for Phase 2 (Start a Trek). Zero React / Expo imports.
 */

export const TREK_RULES = {
  /** Two consecutive ETAs must be at least this far apart */
  minSegmentMinutes: 15,
  /** Plans longer than this are rejected (14-day trek window) */
  maxTrekDays: 14,
  maxGroupSize: 12,
  memberNameMin: 2,
  memberNameMax: 60,
} as const;

// ───────────────────────── QR payloads ─────────────────────────

export type ParsedQrPayload =
  | { readonly kind: 'base'; readonly stationId: string }
  | { readonly kind: 'checkpoint'; readonly routeId: string; readonly checkpointId: string }
  | { readonly kind: 'group'; readonly groupCode: string };

const ID_PATTERN = /^[a-z0-9_-]{2,64}$/i;

/**
 * Parses RescueBeacon QR payloads:
 * - `rb:base:<stationId>`            → trailhead master QR
 * - `rb:cp:<routeId>:<checkpointId>` → on-trail checkpoint QR (Phase 4)
 * - `rb:grp:<RB-842-K>`              → group join code
 * Returns `null` for anything else (foreign QR codes, URLs, garbage).
 */
export function parseRescueBeaconQr(raw: string): ParsedQrPayload | null {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().split(':');
  if (parts.length < 3 || parts[0]?.toLowerCase() !== 'rb') return null;

  const kind = parts[1]?.toLowerCase();
  if (kind === 'base' && parts.length === 3) {
    const stationId = parts[2] ?? '';
    return ID_PATTERN.test(stationId) ? { kind: 'base', stationId } : null;
  }
  if (kind === 'cp' && parts.length === 4) {
    const routeId = parts[2] ?? '';
    const checkpointId = parts[3] ?? '';
    return ID_PATTERN.test(routeId) && ID_PATTERN.test(checkpointId)
      ? { kind: 'checkpoint', routeId, checkpointId }
      : null;
  }
  if (kind === 'grp' && parts.length === 3) {
    const groupCode = normalizeGroupCode(parts[2] ?? '');
    return isValidGroupCode(groupCode) ? { kind: 'group', groupCode } : null;
  }
  return null;
}

/** " syb-01 " → "SYB-01" */
export function normalizeStationCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

export function validateStationCode(input: string): string | null {
  const code = normalizeStationCode(input);
  if (!code) return 'Enter the code printed under the base QR.';
  if (!/^[A-Z]{3}-\d{2}$/.test(code)) return 'Codes look like SYB-01 (3 letters, dash, 2 digits).';
  return null;
}

// ───────────────────────── Group codes ─────────────────────────

/** Letters that are easy to read aloud & on a cracked screen (no I / O). */
const GROUP_CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function normalizeGroupCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidGroupCode(code: string): boolean {
  return /^RB-\d{3}-[A-HJ-NP-Z]$/.test(code);
}

/**
 * Generates a code like `RB-842-K`.
 * `random` is injectable (defaults to Math.random) so tests are deterministic.
 */
export function generateGroupCode(random: () => number = Math.random): string {
  const clamp = (v: number) => (Number.isFinite(v) ? Math.min(Math.max(v, 0), 0.999999) : 0);
  const digits = 100 + Math.floor(clamp(random()) * 900);
  const letter = GROUP_CODE_LETTERS[Math.floor(clamp(random()) * GROUP_CODE_LETTERS.length)];
  return `RB-${digits}-${letter}`;
}

// ───────────────────────── Members ─────────────────────────

export function validateMemberName(
  name: string,
  existing: readonly Pick<DraftGroupMember, 'name'>[] = []
): string | null {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (trimmed.length < TREK_RULES.memberNameMin) return 'Enter the hiker’s name (2+ characters).';
  if (trimmed.length > TREK_RULES.memberNameMax) return 'Name is too long.';
  if (existing.some((m) => m.name.trim().toLowerCase() === trimmed.toLowerCase())) {
    return 'That hiker is already in your group.';
  }
  if (existing.length >= TREK_RULES.maxGroupSize) {
    return `Groups are limited to ${TREK_RULES.maxGroupSize} hikers.`;
  }
  return null;
}

export interface GroupSummary {
  readonly total: number;
  readonly unverified: number;
  /** "Solo", "2 hikers", "3 hikers (1 unverified)" */
  readonly label: string;
}

export function summarizeDraftGroup(
  members: readonly DraftGroupMember[],
  isSolo: boolean
): GroupSummary {
  const total = isSolo ? Math.min(members.length, 1) : members.length;
  const unverified = isSolo ? 0 : members.filter((m) => m.status === 'unverified').length;
  let label: string;
  if (total === 0) label = 'No hikers';
  else if (isSolo || total === 1) label = 'Solo';
  else label = `${total} hikers${unverified > 0 ? ` (${unverified} unverified)` : ''}`;
  return { total, unverified, label };
}

// ───────────────────────── Plan / ETAs ─────────────────────────

export interface PlanIssue {
  readonly checkpointId: string | null;
  readonly message: string;
}

/** Checkpoints the hiker plans ETAs for: every checkpoint after the trailhead (order 0). */
export function getPlannableCheckpoints(route: Route): Route['checkpoints'] {
  return [...route.checkpoints].sort((a, b) => a.order - b.order).filter((cp) => cp.order > 0);
}

export function validatePlannedStops(
  stops: readonly DraftPlannedStop[],
  route: Route
): PlanIssue[] {
  const issues: PlanIssue[] = [];
  const plannable = getPlannableCheckpoints(route);

  if (plannable.length === 0) {
    return [{ checkpointId: null, message: 'This route has no checkpoints to plan.' }];
  }
  if (stops.length !== plannable.length) {
    issues.push({ checkpointId: null, message: 'Every checkpoint needs an ETA.' });
  }

  const maxOffset = TREK_RULES.maxTrekDays * MINUTES_PER_DAY;
  let previous: number | null = null;

  plannable.forEach((cp, index) => {
    const stop = stops[index];
    if (!stop || stop.checkpointId !== cp.id) {
      issues.push({ checkpointId: cp.id, message: `${cp.name} is missing from the plan.` });
      return;
    }
    if (!Number.isFinite(stop.etaOffsetMinutes) || stop.etaOffsetMinutes < 0) {
      issues.push({ checkpointId: cp.id, message: `${cp.name} has an invalid ETA.` });
      return;
    }
    if (stop.etaOffsetMinutes >= maxOffset) {
      issues.push({
        checkpointId: cp.id,
        message: `Plans can span at most ${TREK_RULES.maxTrekDays} days.`,
      });
    }
    if (previous !== null && stop.etaOffsetMinutes - previous < TREK_RULES.minSegmentMinutes) {
      issues.push({
        checkpointId: cp.id,
        message: `${cp.name} must be at least ${TREK_RULES.minSegmentMinutes} min after the previous checkpoint.`,
      });
    }
    previous = stop.etaOffsetMinutes;
  });

  return issues;
}

// ───────────────────────── Whole draft ─────────────────────────

export function validateTrekDraft(draft: TrekDraft, route: Route | null): PlanIssue[] {
  const issues: PlanIssue[] = [];
  if (!draft.baseStationId) {
    issues.push({ checkpointId: null, message: 'Scan the base master QR first.' });
  }
  if (!draft.routeId || !route || route.id !== draft.routeId) {
    issues.push({ checkpointId: null, message: 'Choose a route.' });
    return issues;
  }
  issues.push(...validatePlannedStops(draft.plannedStops, route));

  if (!draft.members.some((m) => m.status === 'leader')) {
    issues.push({ checkpointId: null, message: 'A group leader is required.' });
  }
  if (!draft.isSolo && draft.members.length > TREK_RULES.maxGroupSize) {
    issues.push({
      checkpointId: null,
      message: `Groups are limited to ${TREK_RULES.maxGroupSize} hikers.`,
    });
  }
  if (!isValidGroupCode(draft.groupCode)) {
    issues.push({ checkpointId: null, message: 'Group code is invalid.' });
  }
  return issues;
}
