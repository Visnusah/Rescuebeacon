import {
  ArrowRight,
  ChevronDown,
  Minus,
  Plus,
  Split,
  Square,
  SquareCheck,
  Undo2,
} from 'lucide-react-native';
import React, { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii, TouchTargets } from '@/core/theme/tokens';
import type { ActiveTrek, CheckInDirection } from '@/domain/entities';
import { formatDurationShort, formatIsoTime24h } from '@/domain/formatters/trekTime.formatters';
import {
  assessHeadcount,
  describeSharedCheckIn,
  NOT_SHARED_WITH_CHECK_IN,
} from '@/domain/status/checkpointScan';
import { getTrekProgress, type TrekStop } from '@/domain/status/trekStatus';
import type { CheckInRequest } from '@/state/useTrekStore';
import { TrekProgressTrack } from './ActiveTripCards';

interface CheckInSheetProps {
  trek: ActiveTrek;
  stop: TrekStop;
  skipped: readonly TrekStop[];
  scannedAtMs: number;
  nowMs: number;
  batteryPct: number | null;
  online: boolean;
  busy: boolean;
  errorMessage: string | null;
  /** Group-2 ids chosen in the Split Group sheet (empty until confirmed). */
  splitMemberIds: readonly string[];
  onOpenSplit: () => void;
  onClearSplit: () => void;
  onSend: (request: CheckInRequest) => void;
  onCancel: () => void;
}

const ETA_STEPS = [-15, 15, 60] as const;

/** Phase 4 — Scan Result & Check-in sheet. */
export function CheckInSheet(props: CheckInSheetProps) {
  const { trek, stop, skipped, splitMemberIds } = props;
  const { palette } = useAppTheme();
  const groupSize = trek.group.groupSize;

  const [present, setPresent] = useState<number | null>(null);
  const [direction, setDirection] = useState<CheckInDirection>(
    splitMemberIds.length > 0 ? 'split' : 'continue'
  );
  const [etaOpen, setEtaOpen] = useState(false);
  const [etaDelta, setEtaDelta] = useState(0);
  const [sharedOpen, setSharedOpen] = useState(false);

  const progress = getTrekProgress(trek);
  const stopIndex = progress.stops.findIndex((s) => s.checkpoint.id === stop.checkpoint.id);
  const following = progress.stops[stopIndex + 1] ?? null;
  const canEditEta = !!following && direction !== 'turn_back';
  const headcount = assessHeadcount(present, groupSize);
  const splitReady = direction !== 'split' || splitMemberIds.length > 0;
  const canSend = headcount.canSend && splitReady && !props.busy;
  const nextVersion = trek.itinerary.version + (canEditEta && etaDelta !== 0 ? 1 : 0);
  const splitNames = trek.group.members
    .filter((m) => splitMemberIds.includes(m.id))
    .map((m) => m.name);

  const chooseDirection = (d: CheckInDirection) => {
    setDirection(d);
    if (d === 'split') props.onOpenSplit();
    else if (splitMemberIds.length > 0) props.onClearSplit();
    if (d === 'turn_back') setEtaDelta(0);
  };

  const send = () => {
    if (!canSend || present === null) return;
    props.onSend({
      checkpointId: stop.checkpoint.id,
      membersPresent: present,
      direction,
      batteryPct: props.batteryPct,
      etaRevision:
        canEditEta && following && etaDelta !== 0
          ? { checkpointId: following.checkpoint.id, deltaMinutes: etaDelta }
          : null,
      splitMemberIds: direction === 'split' ? splitMemberIds : [],
    });
  };

  const footerHint = !headcount.canSend
    ? headcount.hint
    : !splitReady
      ? 'Choose who turns back in Split group'
      : props.online
        ? headcount.hint
        : 'No signal — saved now, sent when signal returns';

  return (
    <BottomSheetPanel
      accessibilityLabel={`Check in at ${stop.label}`}
      onDismiss={props.busy ? undefined : props.onCancel}
      footer={
        <>
          <GlassButton
            label={props.online ? 'Send check-in' : 'Save check-in'}
            onPress={send}
            disabled={!canSend}
            loading={props.busy}
            accessibilityHint="Sends this check-in to the base station"
          />
          <Text style={[styles.footerHint, { color: palette.textSecondary }]}>{footerHint}</Text>
        </>
      }
    >
      <View style={styles.headerRow}>
        <Text style={[styles.eyebrow, { color: palette.accent }]}>Checkpoint scanned</Text>
        <Text style={[styles.time, { color: palette.textSecondary }]}>
          {formatIsoTime24h(new Date(props.scannedAtMs).toISOString())}
        </Text>
      </View>
      <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
        {stop.label} · {stop.checkpoint.name}
      </Text>
      <TrekProgressTrack progress={{ ...progress, next: stop }} />

      {skipped.length > 0 ? (
        <DemoNoticeBanner
          title={`${skipped.map((s) => s.label).join(', ')} not scanned`}
          subtitle="Skipped checkpoints show as missed to the base station."
        />
      ) : null}

      {props.errorMessage ? (
        <DemoNoticeBanner tone="error" title="Couldn’t save check-in" subtitle={props.errorMessage} />
      ) : null}

      <SafeWidget name="HeadcountCard">
        <View
          style={[
            styles.card,
            { borderColor: palette.borderSubtle, backgroundColor: palette.surface },
          ]}
        >
          <View style={styles.flex}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Headcount</Text>
            <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
              Wait for the slowest member.
            </Text>
          </View>
          <View style={styles.stepper}>
            <RoundIconButton
              label="Fewer hikers"
              disabled={present === null || present <= 1}
              onPress={() => setPresent((p) => (p === null ? p : Math.max(1, p - 1)))}
            >
              <Minus size={22} color={palette.textPrimary} />
            </RoundIconButton>
            <Text
              style={[styles.count, { color: palette.textPrimary }]}
              accessibilityLabel={
                present === null ? 'Headcount not set' : `${present} of ${groupSize} hikers`
              }
            >
              {present === null ? '—' : present}
            </Text>
            <RoundIconButton
              label="More hikers"
              disabled={present !== null && present >= groupSize}
              onPress={() => setPresent((p) => (p === null ? 1 : Math.min(groupSize, p + 1)))}
            >
              <Plus size={22} color={palette.textPrimary} />
            </RoundIconButton>
          </View>
        </View>
      </SafeWidget>

      <Pressable
        onPress={() => setPresent((p) => (p === groupSize ? null : groupSize))}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: present === groupSize }}
        style={styles.checkRow}
      >
        <Text style={[styles.checkLabel, { color: palette.textPrimary }]}>
          Everyone has arrived{groupSize > 1 ? ` (${groupSize})` : ''}
        </Text>
        {present === groupSize ? (
          <SquareCheck size={30} color={palette.textPrimary} />
        ) : (
          <Square size={30} color={palette.textSecondary} />
        )}
      </Pressable>

      <Text style={[styles.section, { color: palette.textSecondary }]}>Next direction</Text>
      <View style={styles.directions}>
        <DirectionTile
          label="Continue"
          selected={direction === 'continue'}
          onPress={() => chooseDirection('continue')}
          icon={<ArrowRight size={24} color={palette.accent} />}
        />
        <DirectionTile
          label="Turn back"
          selected={direction === 'turn_back'}
          onPress={() => chooseDirection('turn_back')}
          icon={<Undo2 size={24} color={palette.textPrimary} />}
        />
        <DirectionTile
          label="Split group"
          selected={direction === 'split'}
          disabled={groupSize < 2}
          onPress={() => chooseDirection('split')}
          icon={<Split size={24} color={palette.textPrimary} />}
        />
      </View>

      {direction === 'split' && splitNames.length > 0 ? (
        <Pressable onPress={props.onOpenSplit} accessibilityRole="button">
          <Text style={[styles.splitSummary, { color: palette.textSecondary }]}>
            Turning back: {splitNames.join(', ')} ·{' '}
            <Text style={{ color: palette.accent }}>Edit</Text>
          </Text>
        </Pressable>
      ) : null}
      {direction === 'turn_back' ? (
        <Text style={[styles.splitSummary, { color: palette.textSecondary }]}>
          Your next target becomes the base station; the return ETA is estimated for you.
        </Text>
      ) : null}

      {canEditEta && following ? (
        <Accordion
          title={`Edit next ETA (creates plan v${trek.itinerary.version + 1})`}
          accent
          open={etaOpen}
          onToggle={() => setEtaOpen((v) => !v)}
        >
          <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
            {following.label} · {following.checkpoint.name}:{' '}
            <Text style={[styles.mono, { color: palette.textPrimary }]}>
              {formatIsoTime24h(following.etaISO)}
              {etaDelta !== 0
                ? ` → ${formatIsoTime24h(new Date(following.etaMs + etaDelta * 60_000).toISOString())}`
                : ''}
            </Text>
          </Text>
          <View style={styles.etaRow}>
            {ETA_STEPS.map((step) => (
              <Pressable
                key={step}
                onPress={() => setEtaDelta((d) => d + step)}
                accessibilityRole="button"
                accessibilityLabel={`${step > 0 ? 'Later' : 'Earlier'} by ${Math.abs(step)} minutes`}
                style={({ pressed }) => [
                  styles.etaChip,
                  {
                    borderColor: palette.borderSubtle,
                    backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
                  },
                ]}
              >
                <Text style={[styles.etaChipText, { color: palette.textPrimary }]}>
                  {step > 0 ? '+' : '−'}
                  {formatDurationShort(Math.abs(step))}
                </Text>
              </Pressable>
            ))}
            {etaDelta !== 0 ? (
              <Pressable
                onPress={() => setEtaDelta(0)}
                accessibilityRole="button"
                style={styles.etaReset}
              >
                <Text style={[styles.etaChipText, { color: palette.accent }]}>Reset</Text>
              </Pressable>
            ) : null}
          </View>
          {etaDelta !== 0 ? (
            <Text style={[styles.cardSub, { color: palette.textMuted }]}>
              {etaDelta > 0 ? '+' : '−'}
              {formatDurationShort(Math.abs(etaDelta))} for {following.label} and the stops after it, up to your next night.
            </Text>
          ) : null}
        </Accordion>
      ) : null}

      <Accordion
        title="What will be shared"
        open={sharedOpen}
        onToggle={() => setSharedOpen((v) => !v)}
      >
        {describeSharedCheckIn({
          checkpointLabel: stop.label,
          checkpointName: stop.checkpoint.name,
          timeLabel: formatIsoTime24h(new Date(props.nowMs).toISOString()),
          present,
          groupSize,
          direction,
          batteryPct: props.batteryPct,
          itineraryVersion: nextVersion,
        }).map((field) => (
          <View key={field.label} style={styles.sharedRow}>
            <Text style={[styles.cardSub, { color: palette.textSecondary }]}>{field.label}</Text>
            <Text style={[styles.sharedValue, { color: palette.textPrimary }]}>{field.value}</Text>
          </View>
        ))}
        <Text style={[styles.cardSub, { color: palette.textMuted }]}>
          {NOT_SHARED_WITH_CHECK_IN}
        </Text>
      </Accordion>
    </BottomSheetPanel>
  );
}

function RoundIconButton({
  children,
  label,
  disabled,
  onPress,
}: {
  children: ReactNode;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { palette, highContrast } = useAppTheme();
  const size = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.round,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: palette.borderStrong,
          backgroundColor: pressed ? palette.surfaceElevated : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

function DirectionTile({
  label,
  icon,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { palette, highContrast } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        {
          minHeight: highContrast ? 76 : 68,
          borderColor: selected ? palette.accentBorder : palette.borderSubtle,
          borderWidth: selected ? 2 : 1,
          backgroundColor: selected
            ? palette.accentSoft
            : pressed
              ? palette.surfaceElevated
              : palette.surface,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      {icon}
      <Text
        style={[
          styles.tileLabel,
          { color: palette.textPrimary, fontWeight: selected ? '700' : '500' },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Accordion({
  title,
  open,
  onToggle,
  accent = false,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  accent?: boolean;
  children: ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.accordion,
        { borderColor: palette.borderSubtle, backgroundColor: palette.surface },
      ]}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.accordionHeader}
      >
        <Text
          style={[
            styles.accordionTitle,
            { color: accent ? palette.accent : palette.textPrimary },
          ]}
        >
          {title}
        </Text>
        <ChevronDown
          size={18}
          color={palette.textSecondary}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {open ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 15, fontWeight: '600' },
  time: { fontFamily: Fonts.mono, fontSize: 16 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4, marginTop: -8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: 18,
  },
  cardTitle: { fontSize: 19, fontWeight: '700' },
  cardSub: { fontSize: 14.5, lineHeight: 20 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  count: { minWidth: 30, textAlign: 'center', fontSize: 24, fontWeight: '700' },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    minHeight: TouchTargets.minHeight,
  },
  checkLabel: { fontSize: 16.5, fontWeight: '500' },
  section: { fontSize: 15, fontWeight: '500', marginBottom: -6 },
  directions: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.lg,
    paddingVertical: 12,
  },
  tileLabel: { fontSize: 14.5 },
  splitSummary: { fontSize: 14, lineHeight: 19, marginTop: -4 },
  accordion: { borderWidth: 1, borderRadius: Radii.lg },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    minHeight: 48,
  },
  accordionTitle: { fontSize: 15.5, fontWeight: '500', flex: 1 },
  accordionBody: { paddingHorizontal: 18, paddingBottom: 14, gap: 8 },
  mono: { fontFamily: Fonts.mono },
  etaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  etaChip: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaChipText: { fontSize: 15, fontWeight: '600' },
  etaReset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  sharedRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sharedValue: { fontSize: 14.5, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  footerHint: { fontSize: 13.5, textAlign: 'center' },
});
