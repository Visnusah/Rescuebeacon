import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import type { ArrivalRange } from '@/domain/builders/trekPlan.builder';
import type { Checkpoint, DraftPlannedStop } from '@/domain/entities';
import {
  checkpointLetter,
  describePlannedStop,
  formatElevation,
  formatEtaOffset24h,
} from '@/domain/formatters/trekTime.formatters';

interface PlanStopRowProps {
  index: number;
  checkpoint: Checkpoint;
  stop: DraftPlannedStop;
  range: ArrivalRange | null;
  isFinal: boolean;
  isEditing: boolean;
  error: string | null;
  showDivider: boolean;
  onToggleEdit: () => void;
  onShift: (deltaMinutes: number) => void;
  onToggleOvernight: () => void;
}

const SHIFTS: readonly { label: string; delta: number }[] = [
  { label: '−1h', delta: -60 },
  { label: '−15m', delta: -15 },
  { label: '+15m', delta: 15 },
  { label: '+1h', delta: 60 },
];

/**
 * One Build-Plan row: "CP A · Lama Hotel (2,470 m)" + ETA pill.
 * ETAs are adjusted with large ±15m/±1h steppers instead of a tiny time wheel —
 * reliable with gloves and in Expo Go (no native picker dependency).
 */
export function PlanStopRow({
  index,
  checkpoint,
  stop,
  range,
  isFinal,
  isEditing,
  error,
  showDivider,
  onToggleEdit,
  onShift,
  onToggleOvernight,
}: PlanStopRowProps) {
  const { palette } = useAppTheme();
  const title = `CP ${checkpointLetter(index)} · ${checkpoint.name} (${formatElevation(checkpoint.elevationM)})`;
  const eta = formatEtaOffset24h(stop.etaOffsetMinutes);
  const pillBorder = error ? palette.danger : isEditing ? palette.accentBorder : palette.borderSubtle;

  return (
    <View style={[styles.wrapper, showDivider && { borderBottomColor: palette.borderSubtle, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.row}>
        <View style={styles.textCol}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
          <Text style={[styles.sub, { color: palette.textSecondary }]}>
            {describePlannedStop({
              offsetMinutes: stop.etaOffsetMinutes,
              isOvernightStop: stop.isOvernightStop,
              isFinal,
            })}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            void safeHaptics.tap();
            onToggleEdit();
          }}
          accessibilityRole="button"
          accessibilityLabel={`ETA for ${checkpoint.name}: ${eta}. Tap to adjust.`}
          accessibilityState={{ expanded: isEditing }}
          style={({ pressed }) => [
            styles.etaPill,
            { backgroundColor: palette.surfaceInput, borderColor: pillBorder, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.etaText, { color: palette.textPrimary }]}>{eta}</Text>
        </Pressable>
      </View>

      {range ? (
        <Text style={[styles.range, { color: palette.textMuted }]}>
          Most groups arrive {formatEtaOffset24h(range.from)} to {formatEtaOffset24h(range.to)}
        </Text>
      ) : null}
      {range && (range.tooFast || range.afterDark) ? (
        <Text style={[styles.range, { color: palette.textPrimary }]}>
          {range.tooFast
            ? 'Earlier than nearly every group manages.'
            : index > 0
              ? 'After dark. Consider a night at the stop before.'
              : 'After dark. Consider an earlier start.'}
        </Text>
      ) : null}
      {!isFinal ? (
        <Pressable
          onPress={() => {
            void safeHaptics.tap();
            onToggleOvernight();
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: stop.isOvernightStop }}
          accessibilityLabel={`Overnight stop at ${checkpoint.name}`}
          hitSlop={8}
          style={styles.checkRow}
        >
          <View
            style={[
              styles.checkbox,
              stop.isOvernightStop
                ? { backgroundColor: palette.accent, borderColor: palette.accent }
                : { borderColor: palette.borderStrong },
            ]}
          >
            {stop.isOvernightStop ? <Check size={15} color={palette.accentText} strokeWidth={3} /> : null}
          </View>
          <Text
            style={[
              styles.checkLabel,
              { color: stop.isOvernightStop ? palette.accent : palette.textSecondary },
            ]}
          >
            Overnight stop
          </Text>
        </Pressable>
      ) : null}

      {isEditing ? (
        <View style={styles.shiftRow}>
          {SHIFTS.map((s) => (
            <Pressable
              key={s.label}
              onPress={() => {
                void safeHaptics.tap();
                onShift(s.delta);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Shift ETA ${s.delta > 0 ? 'later' : 'earlier'} by ${Math.abs(s.delta)} minutes`}
              style={({ pressed }) => [
                styles.shiftButton,
                {
                  backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.shiftText, { color: palette.textPrimary }]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16.5,
    lineHeight: 22,
  },
  sub: {
    fontSize: 14.5,
  },
  range: {
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 4,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    minHeight: 32,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  etaPill: {
    minWidth: 128,
    minHeight: 54,
    borderRadius: Radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  etaText: {
    fontFamily: Fonts.mono,
    fontSize: 17,
    fontWeight: '600',
  },
  shiftRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  shiftButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftText: {
    fontFamily: Fonts.mono,
    fontSize: 14.5,
    fontWeight: '600',
  },
  error: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 8,
  },
});
