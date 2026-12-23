import { ChevronDown, FlaskConical } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { GlassCard } from '@/components/layout/GlassCard';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import { formatDurationShort, formatIsoTime24h } from '@/domain/formatters/trekTime.formatters';

interface DemoStatusControlsProps {
  nowMs: number;
  clockOffsetMinutes: number;
  /** Label of the next checkpoint ("CP B"), null when every checkpoint is done. */
  nextLabel: string | null;
  forceOffline: boolean;
  lowBatterySimulated: boolean;
  sosActive: boolean;
  onAdvance: (minutes: number) => void;
  /** Jumps the clock to where the next checkpoint turns yellow or orange. */
  onJumpTo: (rung: 'late' | 'check') => void;
  onResetClock: () => void;
  /** Opens the Phase 4 checkpoint scanner (it has its own demo-QR fallback). */
  onOpenScanner: () => void;
  onToggleOffline: () => void;
  onToggleLowBattery: () => void;
  onCancelSos: () => void;
}

/**
 * Expo Go has no second phone, no real trail and no coordinator — these controls let a
 * tester walk every escalation colour in a minute. Collapsed by default; never persisted.
 */
export function DemoStatusControls(props: DemoStatusControlsProps) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const shift =
    props.clockOffsetMinutes === 0
      ? 'Real time'
      : `${props.clockOffsetMinutes > 0 ? '+' : '−'}${formatDurationShort(Math.abs(props.clockOffsetMinutes))}`;

  return (
    <GlassCard radius={Radii.xl} padding={0}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Demo controls"
        accessibilityHint="Simulate time passing, check-ins, signal loss and low battery"
        style={styles.header}
      >
        <View style={[styles.iconWrap, { backgroundColor: palette.accentSoft }]}>
          <FlaskConical size={18} color={palette.accent} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Demo controls</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Trek clock {formatIsoTime24h(new Date(props.nowMs).toISOString())} · {shift}
          </Text>
        </View>
        <ChevronDown
          size={20}
          color={palette.textSecondary}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>

      {open ? (
        <View style={styles.body}>
          <Text style={[styles.section, { color: palette.textMuted }]}>Time</Text>
          <View style={styles.chips}>
            <SelectableChip columns={2} label="+15 min" selected={false} onPress={() => props.onAdvance(15)} />
            <SelectableChip columns={2} label="+1 h" selected={false} onPress={() => props.onAdvance(60)} />
            {props.nextLabel ? (
              <>
                <SelectableChip columns={2}
                  label={`Late for ${props.nextLabel}`}
                  selected={false}
                  onPress={() => props.onJumpTo('late')}
                />
                <SelectableChip columns={2}
                  label="Time to check"
                  selected={false}
                  onPress={() => props.onJumpTo('check')}
                />
              </>
            ) : null}
            <SelectableChip columns={2}
              label="Real time"
              selected={props.clockOffsetMinutes === 0}
              onPress={props.onResetClock}
            />
          </View>

          <Text style={[styles.section, { color: palette.textMuted }]}>Trail</Text>
          <View style={styles.chips}>
            {props.nextLabel ? (
              <SelectableChip columns={2}
                label={`Scan ${props.nextLabel}`}
                selected={false}
                onPress={props.onOpenScanner}
              />
            ) : null}
            {props.sosActive ? (
              <SelectableChip columns={2} label="Cancel SOS" selected={false} onPress={props.onCancelSos} />
            ) : null}
          </View>

          <Text style={[styles.section, { color: palette.textMuted }]}>Device</Text>
          <View style={styles.chips}>
            <SelectableChip columns={2}
              label="No signal"
              selected={props.forceOffline}
              onPress={props.onToggleOffline}
            />
            <SelectableChip columns={2}
              label="Battery 18%"
              selected={props.lowBatterySimulated}
              onPress={props.onToggleLowBattery}
            />
          </View>

          <Text style={[styles.footnote, { color: palette.textMuted }]}>
            The scanner offers a demo checkpoint QR when the camera isn’t available.
          </Text>
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    minHeight: TouchTargets.minHeight,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '600' },
  subtitle: { fontSize: 13 },
  body: { paddingHorizontal: 16, paddingBottom: 18, gap: 10 },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footnote: { fontSize: 12, marginTop: 4 },
});
