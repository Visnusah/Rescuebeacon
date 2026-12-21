import { Minus, Plus, Square, SquareCheck, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import type { ActiveTrek } from '@/domain/entities';
import { totalHikers } from '@/domain/status/trekGroup';
import { getTrekProgress } from '@/domain/status/trekStatus';

interface CloseTrekSheetProps {
  trek: ActiveTrek;
  busy: boolean;
  errorMessage: string | null;
  onClose: (membersBack: number) => void;
  onCancel: () => void;
}

/** Phase 5 — base master QR scanned: count who is back, then close the trip. */
export function CloseTrekSheet({ trek, busy, errorMessage, onClose, onCancel }: CloseTrekSheetProps) {
  const { palette, highContrast } = useAppTheme();
  const total = totalHikers(trek);
  const [count, setCount] = useState<number | null>(null);
  const progress = getTrekProgress(trek);
  const unscanned = progress.stops.length - progress.completedCount;
  const size = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  const everyone = count === total;
  const missing = count === null ? 0 : total - count;

  const step = (delta: number) =>
    setCount((c) => Math.max(0, Math.min(total, (c ?? (delta > 0 ? 0 : total)) + delta)));

  return (
    <BottomSheetPanel
      accessibilityLabel="Close trip at base"
      onDismiss={onCancel}
      footer={
        <>
          <GlassButton
            label="Close trip"
            onPress={() => count !== null && onClose(count)}
            disabled={count === null}
            loading={busy}
          />
          <Text style={[styles.hint, { color: palette.textSecondary }]}>
            {count === null
              ? 'Count everyone back at base first'
              : missing > 0
                ? `${missing} not back: the base desk is told when you close`
                : 'Everyone is back'}
          </Text>
        </>
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.eyebrow, { color: palette.accent }]}>Base station scanned</Text>
          <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
            Back at base?
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {trek.route.name} · {progress.completedCount} of {progress.stops.length} checkpoints
            scanned
          </Text>
        </View>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Keep trekking"
          style={({ pressed }) => [
            styles.round,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
            },
          ]}
        >
          <X size={22} color={palette.textPrimary} />
        </Pressable>
      </View>

      {unscanned > 0 && !trek.returnTrip ? (
        <DemoNoticeBanner
          title={`${unscanned} checkpoint${unscanned === 1 ? '' : 's'} not scanned`}
          subtitle="Closing now records this trip as returned early."
        />
      ) : null}
      {trek.sos ? (
        <DemoNoticeBanner
          tone="error"
          title="An SOS is still open"
          subtitle="Closing the trip keeps it on record. Tell the base desk everyone’s status."
        />
      ) : null}
      {errorMessage ? (
        <DemoNoticeBanner tone="error" title="Couldn’t close the trip" subtitle={errorMessage} />
      ) : null}

      <Text style={[styles.label, { color: palette.textSecondary }]}>Hikers back at base</Text>
      <View style={styles.stepper}>
        <Pressable
          onPress={() => step(-1)}
          accessibilityRole="button"
          accessibilityLabel="One fewer hiker"
          style={[styles.stepButton, { width: size, height: size, borderColor: palette.borderStrong }]}
        >
          <Minus size={22} color={palette.textPrimary} />
        </Pressable>
        <Text
          style={[styles.count, { color: palette.textPrimary }]}
          accessibilityLabel={count === null ? 'No headcount yet' : `${count} of ${total} hikers`}
        >
          {count === null ? '—' : count}
          <Text style={[styles.of, { color: palette.textSecondary }]}> / {total}</Text>
        </Text>
        <Pressable
          onPress={() => step(1)}
          accessibilityRole="button"
          accessibilityLabel="One more hiker"
          style={[styles.stepButton, { width: size, height: size, borderColor: palette.borderStrong }]}
        >
          <Plus size={22} color={palette.textPrimary} />
        </Pressable>
      </View>

      <Pressable
        onPress={() => setCount(everyone ? null : total)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: everyone }}
        style={[styles.checkRow, { minHeight: size }]}
      >
        {everyone ? (
          <SquareCheck size={24} color={palette.accent} />
        ) : (
          <Square size={24} color={palette.textSecondary} />
        )}
        <Text style={[styles.checkText, { color: palette.textPrimary }]}>
          Everyone is back ({total})
        </Text>
      </Pressable>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 14, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  round: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepButton: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 40, fontWeight: '800' },
  of: { fontSize: 20, fontWeight: '500' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkText: { fontSize: 17 },
  hint: { fontSize: 13.5, textAlign: 'center' },
});
