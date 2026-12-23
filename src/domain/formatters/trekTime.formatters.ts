/**
 * Pure time formatting helpers for trek plans.
 * ETAs are stored as `etaOffsetMinutes` from 00:00 on trek day 1 (see DraftPlannedStop).
 */

export const MINUTES_PER_DAY = 24 * 60;

export interface EtaParts {
  /** 1-based trek day */
  readonly dayNumber: number;
  /** 0..1439 */
  readonly minutesOfDay: number;
}

export function splitEtaOffset(offsetMinutes: number): EtaParts {
  const safe = Number.isFinite(offsetMinutes) ? Math.max(0, Math.round(offsetMinutes)) : 0;
  return {
    dayNumber: Math.floor(safe / MINUTES_PER_DAY) + 1,
    minutesOfDay: safe % MINUTES_PER_DAY,
  };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function wrapMinutesOfDay(minutes: number): number {
  const m = Number.isFinite(minutes) ? Math.round(minutes) : 0;
  return ((m % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** 690 → "11:30 AM", 960 → "04:00 PM", 0 → "12:00 AM" */
export function formatMinutesOfDay12h(minutesOfDay: number): string {
  const m = wrapMinutesOfDay(minutesOfDay);
  const hours24 = Math.floor(m / 60);
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${pad2(hours12)}:${pad2(m % 60)} ${suffix}`;
}

/** 690 → "11:30", 960 → "16:00" */
export function formatMinutesOfDay24h(minutesOfDay: number): string {
  const m = wrapMinutesOfDay(minutesOfDay);
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function formatEtaOffset12h(offsetMinutes: number): string {
  return formatMinutesOfDay12h(splitEtaOffset(offsetMinutes).minutesOfDay);
}

export function formatEtaOffset24h(offsetMinutes: number): string {
  return formatMinutesOfDay24h(splitEtaOffset(offsetMinutes).minutesOfDay);
}

/** 0 → "A", 1 → "B" … 25 → "Z", 26 → "27" (falls back to 1-based number) */
export function checkpointLetter(index: number): string {
  if (!Number.isInteger(index) || index < 0) return '?';
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

/** Subtitle under each Build Plan row: "Day 1 stop", "Day 1 · overnight", "Day 2 turnaround". */
export function describePlannedStop(params: {
  offsetMinutes: number;
  isOvernightStop: boolean;
  isFinal: boolean;
}): string {
  const { dayNumber } = splitEtaOffset(params.offsetMinutes);
  if (params.isFinal) return `Day ${dayNumber} turnaround`;
  if (params.isOvernightStop) return `Day ${dayNumber} · overnight`;
  return `Day ${dayNumber} stop`;
}

/** 3870 → "3,870 m" */
export function formatElevation(meters: number): string {
  const rounded = Math.round(meters);
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} m`;
}

/** ISO → device-local "11:30 AM". Returns "—" for invalid input. */
export function formatIsoTime12h(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatMinutesOfDay12h(d.getHours() * 60 + d.getMinutes());
}

/** ISO → device-local "16:00". Returns "—" for invalid input. */
export function formatIsoTime24h(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatMinutesOfDay24h(d.getHours() * 60 + d.getMinutes());
}

/** Epoch ms → device-local "16:00". */
export function formatClock(ms: number): string {
  return formatIsoTime24h(new Date(ms).toISOString());
}

/** Countdown "HH:MM" (hours may exceed 24 on multi-day segments): 102 → "01:42". */
export function formatCountdownHM(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
}

/** Overdue badge "+H:MM": 18 → "+0:18", 65 → "+1:05". */
export function formatOverdueHM(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  return `+${Math.floor(safe / 60)}:${pad2(safe % 60)}`;
}

/** Duration "2h 15m" / "45m" / "3h". */
export function formatDurationShort(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ISO → "Nov 14" (device-local date). Returns "—" for invalid input. */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${MONTHS[d.getMonth()]} ${pad2(d.getDate())}`;
}
