import { BatteryLow, ChevronRight, CloudUpload, Siren, ThumbsUp } from 'lucide-react-native';
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { StatusPill } from '@/components/feedback/StatusPill';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { StatusRing } from '@/components/status/StatusRing';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, Fonts, Radii, TouchTargets } from '@/core/theme/tokens';
import type { ActiveTrek, EscalationLevel } from '@/domain/entities';
import {
  formatCountdownHM,
  formatElevation,
  formatIsoTime24h,
  formatOverdueHM,
} from '@/domain/formatters/trekTime.formatters';
import {
  ESCALATION_RULES,
  formatSegmentLabel,
  type TrekProgress,
  type TrekStatusSnapshot,
} from '@/domain/status/trekStatus';

/** Ring + accent colour per escalation level (status colours only ever mean status). */
export function levelColor(level: EscalationLevel): string {
  return EscalationColors[level].solid;
}

/** Tappable status pill (header accessory) — opens the escalation ladder. */
export function StatusPillButton({
  level,
  onPress,
}: {
  level: EscalationLevel;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Open escalation ladder"
      accessibilityHint="Explains what each status colour means"
      style={styles.pillTap}
    >
      <StatusPill level={level} />
    </Pressable>
  );
}

// ─── Signal banners ─────────────────────────────────────────────────────────

export function SignalBanners({
  online,
  batteryPct,
}: {
  online: boolean;
  batteryPct: number | null;
}) {
  const { palette } = useAppTheme();
  const lowBattery = batteryPct !== null && batteryPct <= ESCALATION_RULES.lowBatteryPct;
  if (online && !lowBattery) return null;
  return (
    <View style={styles.bannerStack}>
      {!online ? (
        <OfflineBanner title="Offline mode" message="Check-ins queue until signal returns." />
      ) : null}
      {lowBattery ? (
        <GlassCard radius={Radii.lg} padding={14}>
          <View style={styles.bannerRow}>
            <View style={[styles.bannerIcon, { backgroundColor: palette.accentSoft }]}>
              <BatteryLow size={18} color={palette.accent} />
            </View>
            <Text style={[styles.bannerText, { color: palette.textPrimary }]}>
              Low battery ({batteryPct}%) · Conserve power between scans.
            </Text>
          </View>
        </GlassCard>
      ) : null}
    </View>
  );
}

// ─── Progress track (Base → CP A → …) ───────────────────────────────────────

export function TrekProgressTrack({ progress }: { progress: TrekProgress }) {
  const { palette } = useAppTheme();
  const nodes = [
    { key: 'base', label: 'Base', done: true, current: false },
    ...progress.stops.map((s) => ({
      key: s.checkpoint.id,
      label: s.label,
      done: !!s.checkIn,
      current: progress.next?.checkpoint.id === s.checkpoint.id,
    })),
  ];
  const lastDoneIndex = nodes.reduce((acc, n, i) => (n.done ? i : acc), 0);
  const doneFraction = nodes.length > 1 ? lastDoneIndex / (nodes.length - 1) : 1;

  return (
    <View
      style={styles.track}
      accessible
      accessibilityLabel={`Progress: ${progress.completedCount} of ${progress.stops.length} checkpoints checked in${
        progress.next ? `, next ${progress.next.label}` : ''
      }`}
    >
      <View style={[styles.trackLine, { backgroundColor: palette.borderStrong }]}>
        <View
          style={[
            styles.trackLineDone,
            { width: `${doneFraction * 100}%`, backgroundColor: palette.accent },
          ]}
        />
      </View>
      {nodes.map((n) => (
        <View key={n.key} style={styles.trackNode}>
          <View style={styles.trackDotSlot}>
            {n.current ? (
              <View style={[styles.trackDotHalo, { backgroundColor: palette.accentSoft }]}>
                <View style={[styles.trackDot, { backgroundColor: palette.accent }]} />
              </View>
            ) : (
              <View
                style={[
                  styles.trackDot,
                  n.done
                    ? { backgroundColor: palette.accent }
                    : {
                        backgroundColor: palette.canvas,
                        borderWidth: 2.5,
                        borderColor: palette.textSecondary,
                      },
                ]}
              />
            )}
          </View>
          <Text
            style={[
              styles.trackLabel,
              {
                color: n.current ? palette.textPrimary : palette.textSecondary,
                fontWeight: n.current ? '700' : '500',
              },
            ]}
          >
            {n.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Status hero (ring) ─────────────────────────────────────────────────────

function RingCaption({ top, big, sub }: { top: ReactNode; big: string; sub: string }) {
  const { palette } = useAppTheme();
  return (
    <>
      {typeof top === 'string' ? (
        <Text style={[styles.ringTop, { color: palette.textSecondary }]}>{top}</Text>
      ) : (
        top
      )}
      <Text
        style={[styles.ringBig, { color: palette.textPrimary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {big}
      </Text>
      <Text style={[styles.ringSub, { color: palette.textSecondary }]} numberOfLines={2}>
        {sub}
      </Text>
    </>
  );
}

function heroMessage(status: TrekStatusSnapshot): string | null {
  const nextLabel = status.progress.next?.label ?? 'the next checkpoint';
  switch (status.level) {
    case 'yellow':
      return status.reason === 'ok_ping_received'
        ? `Status sent. Scan at ${nextLabel} when you arrive.`
        : 'Running late. Your last log may still be on its way.';
    case 'orange':
      return status.reason === 'low_battery_silence'
        ? 'Late on low battery. A coordinator will verify your group.'
        : 'Later than expected. A coordinator will verify your group.';
    default:
      return null;
  }
}

export function StatusHeroCard({
  status,
  sosDelivered,
  onSendOk,
  sendingOk,
}: {
  status: TrekStatusSnapshot;
  sosDelivered: boolean;
  onSendOk: () => void;
  sendingOk: boolean;
}) {
  const { palette } = useAppTheme();
  const { level, progress } = status;
  const next = progress.next;
  const color = levelColor(level);
  const message = heroMessage(status);
  const isRed = level === 'red';

  let caption: ReactNode;
  let a11y: string;
  if (isRed) {
    const segment = formatSegmentLabel(status.segment);
    caption = (
      <RingCaption
        top={
          <View style={styles.sosGlyph}>
            <Siren size={26} color={color} strokeWidth={2.4} />
          </View>
        }
        big="SOS Saved"
        sub={segment}
      />
    );
    a11y = `SOS saved, ${segment}`;
  } else if (!next) {
    caption = <RingCaption top="All checkpoints" big="Done" sub="Head back to base" />;
    a11y = 'All checkpoints checked in';
  } else if (status.minutesUntilEta !== null) {
    const countdown = formatCountdownHM(status.minutesUntilEta);
    const eta = formatIsoTime24h(next.etaISO);
    caption = <RingCaption top={`Until ${next.label} ETA`} big={countdown} sub={`${eta} planned`} />;
    a11y = `${countdown} until ${next.label} ETA, planned ${eta}`;
  } else {
    const overdue = formatOverdueHM(status.overdueMinutes);
    const eta = formatIsoTime24h(next.etaISO);
    caption = (
      <RingCaption
        top={level === 'green' ? 'Due now' : 'Overdue by'}
        big={overdue}
        sub={`${next.label} · ${eta} ETA`}
      />
    );
    a11y = `Overdue by ${status.overdueMinutes} minutes, ${next.label} ETA ${eta}`;
  }

  return (
    <GlassCard
      radius={Radii.xl}
      padding={24}
      style={isRed ? { borderColor: EscalationColors.red.border } : undefined}
    >
      <View style={styles.heroBody}>
        <StatusRing fraction={status.ringFraction} color={color} accessibilityLabel={a11y}>
          {caption}
        </StatusRing>

        {level === 'green' ? <TrekProgressTrack progress={progress} /> : null}

        {message ? (
          <Text style={[styles.heroMessage, { color: palette.textSecondary }]}>{message}</Text>
        ) : null}

        {level === 'orange' ? (
          <GlassButton
            label="I’m OK — send status"
            onPress={onSendOk}
            loading={sendingOk}
            leftIcon={<ThumbsUp size={20} color={palette.accentText} />}
            accessibilityHint="Tells the coordinator your group is safe but running late"
          />
        ) : null}

        {isRed ? <SosNotice delivered={sosDelivered} /> : null}
      </View>
    </GlassCard>
  );
}

function SosNotice({ delivered }: { delivered: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.sosNotice,
        { borderColor: palette.borderSubtle, backgroundColor: palette.surfaceInput },
      ]}
    >
      <Text style={[styles.sosNoticeTitle, { color: palette.textPrimary }]}>
        {delivered
          ? 'Your SOS reached the base station (demo).'
          : 'Your SOS is saved and queued for dispatch.'}
      </Text>
      <Text style={[styles.sosNoticeBody, { color: palette.textSecondary }]}>
        Delivery is not guaranteed without signal. Contact local emergency services directly if
        you can.
      </Text>
    </View>
  );
}

// ─── Next checkpoint ────────────────────────────────────────────────────────

export function NextCheckpointCard({
  status,
  online,
}: {
  status: TrekStatusSnapshot;
  online: boolean;
}) {
  const { palette } = useAppTheme();
  const next = status.progress.next;
  if (!next) return null;

  const details = [
    next.isOvernightStop ? 'Overnight stop' : null,
    status.estimatedKmLeft !== null ? `~${status.estimatedKmLeft.toFixed(1)} km left` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <GlassCard radius={Radii.xl} padding={20}>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>
            {status.progress.returning ? 'Turned back · heading to base' : 'Next checkpoint'}
          </Text>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            {next.checkpoint.name} ({formatElevation(next.checkpoint.elevationM)})
          </Text>
          {details && status.level === 'green' ? (
            <Text style={[styles.cardSub, { color: palette.textSecondary }]}>{details}</Text>
          ) : null}
        </View>
        {online ? (
          <Text style={[styles.monoEta, { color: palette.accent }]}>
            {formatIsoTime24h(next.etaISO)}
          </Text>
        ) : (
          <View style={[styles.queuedPill, { borderColor: palette.borderStrong }]}>
            <CloudUpload size={16} color={palette.textPrimary} />
            <Text style={[styles.queuedText, { color: palette.textPrimary }]}>Queued</Text>
          </View>
        )}
      </View>
    </GlassCard>
  );
}

// ─── Group + Sync ───────────────────────────────────────────────────────────

export function GroupSyncRow({
  trek,
  status,
  batteryPct,
}: {
  trek: ActiveTrek;
  status: TrekStatusSnapshot;
  batteryPct: number | null;
}) {
  const { palette } = useAppTheme();
  const size = trek.group.groupSize;
  const unverified = trek.group.members.filter((m) => !m.verifiedAtLastScan).length;
  const last = status.progress.lastCompleted;

  const latestDelivery = last?.checkIn?.deliveryState ?? null;
  const syncTitle =
    latestDelivery === null ? 'Started' : latestDelivery === 'queued' ? 'Queued' : 'Delivered';
  const syncSub = last?.checkIn
    ? `${last.label} · ${formatIsoTime24h(last.checkIn.timestamp)}`
    : `Base · ${formatIsoTime24h(trek.startedAt)}`;

  return (
    <View style={styles.twoUp}>
      <GlassCard radius={Radii.xl} padding={18} style={styles.flex}>
        <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>Group</Text>
        <Text style={[styles.statTitle, { color: palette.textPrimary }]}>
          {size === 1 ? 'Solo' : `${size} hikers`}
        </Text>
        <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
          {[
            unverified > 0 ? `${unverified} unverified` : 'All verified',
            trek.splits.length > 0
              ? `${trek.splits.reduce((n, sp) => n + sp.memberIds.length, 0)} split off`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </GlassCard>
      <GlassCard radius={Radii.xl} padding={18} style={styles.flex}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>Sync</Text>
          <Text
            style={[styles.cardEyebrow, { color: palette.textSecondary }]}
            accessibilityLabel={batteryPct === null ? 'Battery unknown' : `Battery ${batteryPct}%`}
          >
            {batteryPct === null ? '—' : `${batteryPct}%`}
          </Text>
        </View>
        <Text style={[styles.statTitle, { color: palette.textPrimary }]}>{syncTitle}</Text>
        <Text style={[styles.cardSub, { color: palette.textSecondary }]}>{syncSub}</Text>
      </GlassCard>
    </View>
  );
}

// ─── Red: search zone ───────────────────────────────────────────────────────

export function SearchZoneCard({ trek, status }: { trek: ActiveTrek; status: TrekStatusSnapshot }) {
  const { palette } = useAppTheme();
  if (!trek.sos) return null;
  const { fromName, toName } = status.segment;
  const sent = trek.sos.deliveryState !== 'queued';
  return (
    <GlassCard radius={Radii.xl} padding={20}>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>
            Search zone {sent ? 'shared' : 'ready to share'}
          </Text>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            {fromName} → {toName ?? 'beyond the last checkpoint'}
          </Text>
        </View>
        <Text style={[styles.sentLabel, { color: palette.accent }]}>{sent ? 'Sent' : 'Queued'}</Text>
      </View>
    </GlassCard>
  );
}

// ─── SOS pill ───────────────────────────────────────────────────────────────

export function SosPillButton({ onPress, label = 'SOS' }: { onPress: () => void; label?: string }) {
  const { palette, highContrast } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={label === 'SOS' ? 'Asks you to confirm before raising an SOS' : undefined}
      style={({ pressed }) => [
        styles.sosPill,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          borderColor: palette.borderStrong,
          backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceGlass,
        },
      ]}
    >
      <Text style={[styles.sosMark, { color: EscalationColors.red.solid }]}>SOS</Text>
      <Text style={[styles.sosLabel, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Small link row ─────────────────────────────────────────────────────────

export function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[styles.linkText, { color: palette.textSecondary }]}>{label}</Text>
      <ChevronRight size={16} color={palette.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pillTap: { paddingTop: 22 },
  bannerStack: { gap: 10 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '500' },
  heroBody: { alignItems: 'center', gap: 22 },
  ringTop: { fontSize: 15, fontWeight: '500', textAlign: 'center' },
  ringBig: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  ringSub: { fontSize: 15, fontWeight: '500', textAlign: 'center' },
  sosGlyph: { marginBottom: 2 },
  heroMessage: { fontSize: 15, lineHeight: 21, textAlign: 'center', paddingHorizontal: 8 },
  track: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trackLine: {
    position: 'absolute',
    top: 11,
    left: 28,
    right: 28,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  trackLineDone: { height: 3 },
  trackNode: { width: 56, alignItems: 'center', gap: 6 },
  trackDotSlot: { height: 24, alignItems: 'center', justifyContent: 'center' },
  trackDot: { width: 14, height: 14, borderRadius: 7 },
  trackDotHalo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackLabel: { fontSize: 12.5 },
  sosNotice: {
    alignSelf: 'stretch',
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: 16,
    gap: 6,
  },
  sosNoticeTitle: { fontSize: 15.5, lineHeight: 21, fontWeight: '500' },
  sosNoticeBody: { fontSize: 14, lineHeight: 19 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardEyebrow: { fontSize: 14, fontWeight: '500' },
  cardTitle: { fontSize: 20, fontWeight: '700', marginTop: 4, lineHeight: 26 },
  cardSub: { fontSize: 15, marginTop: 4 },
  statTitle: { fontSize: 24, fontWeight: '700', marginTop: 6 },
  monoEta: { fontFamily: Fonts.mono, fontSize: 17, fontWeight: '600' },
  queuedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  queuedText: { fontSize: 14, fontWeight: '600' },
  twoUp: { flexDirection: 'row', gap: 12 },
  sentLabel: { fontSize: 15, fontWeight: '600' },
  sosPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 24,
  },
  sosMark: { fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  sosLabel: { fontSize: 17, fontWeight: '600' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: TouchTargets.iconButton,
  },
  linkText: { fontSize: 14, fontWeight: '500' },
});
