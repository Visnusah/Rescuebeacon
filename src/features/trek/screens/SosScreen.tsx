import { useRouter } from 'expo-router';
import { CloudOff, Siren, X } from 'lucide-react-native';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, Radii, TouchTargets } from '@/core/theme/tokens';
import type { ActiveTrek } from '@/domain/entities';
import { formatIsoTime24h } from '@/domain/formatters/trekTime.formatters';
import { describeSegment, formatSegmentLabel, getTrekProgress } from '@/domain/status/trekStatus';
import { useTrekStore } from '@/state/useTrekStore';
import { SosHoldButton } from '../components/SosHoldButton';
import { useTrekStatus } from '../hooks/useTrekStatus';

const DISCLAIMER =
  'RescueBeacon does not replace emergency services. Call local rescue directly if you have signal.';

/** Phase 5 — SOS Hold & Confirm (full-screen modal), then the saved-SOS state. */
export function SosScreen() {
  const router = useRouter();
  const { palette, highContrast } = useAppTheme();
  const live = useTrekStatus();
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const clearError = useTrekStore((s) => s.clearError);
  const raiseSos = useTrekStore((s) => s.raiseSos);
  const cancelSos = useTrekStore((s) => s.cancelSos);
  const closeSize = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;

  const close = () => {
    clearError();
    router.back();
  };

  const send = () => {
    if (!live || isBusy) return;
    void raiseSos(live.actionContext, live.signals.batteryPct);
  };

  const confirmForScreenReader = () => {
    Alert.alert('Send an SOS?', 'Coordinators get your last checkpoint, headcount and battery.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send SOS', style: 'destructive', onPress: send },
    ]);
  };

  const confirmCancel = () => {
    Alert.alert('Cancel this SOS?', 'Only cancel if everyone is safe.', [
      { text: 'Keep SOS', style: 'cancel' },
      { text: 'Cancel SOS', style: 'destructive', onPress: () => void cancelSos() },
    ]);
  };

  return (
    <AuroraBackground>
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close SOS"
            style={({ pressed }) => [
              styles.round,
              {
                width: closeSize,
                height: closeSize,
                borderRadius: closeSize / 2,
                borderColor: palette.borderSubtle,
                backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceGlass,
              },
            ]}
          >
            <X size={24} color={palette.textPrimary} />
          </Pressable>
          <View style={[styles.badge, { backgroundColor: EscalationColors.red.solid }]}>
            <Siren size={16} color={EscalationColors.red.text} />
            <Text style={[styles.badgeText, { color: EscalationColors.red.text }]}>
              Emergency SOS
            </Text>
          </View>
          <View style={{ width: closeSize }} />
        </View>

        {!live ? (
          <View style={styles.center}>
            <DemoNoticeBanner
              title="No active trek"
              subtitle="SOS is linked to an active trek so coordinators know where to look."
              actionLabel="Close"
              onAction={close}
            />
          </View>
        ) : live.trek.sos ? (
          <SafeWidget name="SosSavedPanel">
            <SosSavedPanel
              trek={live.trek}
              online={live.signals.online}
              onDone={close}
              onCancelSos={confirmCancel}
            />
          </SafeWidget>
        ) : (
          <View style={styles.center}>
            <SafeWidget name="SosHoldButton">
              <SosHoldButton
                onConfirm={send}
                disabled={isBusy}
                onAccessibilityConfirm={confirmForScreenReader}
              />
            </SafeWidget>
            <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
              Press and hold for SOS
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              Sends your last scanned checkpoint, group headcount, and battery level to
              coordinators.
            </Text>
            {lastError ? (
              <DemoNoticeBanner
                tone="error"
                title="Couldn’t save the SOS"
                subtitle={lastError.message}
                actionLabel="Dismiss"
                onAction={clearError}
              />
            ) : null}
          </View>
        )}

        <Text style={[styles.disclaimer, { color: palette.textSecondary }]}>{DISCLAIMER}</Text>
      </SafeAreaView>
    </AuroraBackground>
  );
}

function SosSavedPanel({
  trek,
  online,
  onDone,
  onCancelSos,
}: {
  trek: ActiveTrek;
  online: boolean;
  onDone: () => void;
  onCancelSos: () => void;
}) {
  const { palette } = useAppTheme();
  const sos = trek.sos;
  if (!sos) return null;
  const progress = getTrekProgress(trek);
  const where = formatSegmentLabel(
    describeSegment(progress, sos.fromCheckpointId, sos.toCheckpointId)
  );
  const last = progress.lastCompleted;
  const delivered = sos.deliveryState === 'delivered';
  const rows = [
    {
      label: 'Last checkpoint',
      value: last ? `${last.label} · ${last.checkpoint.name}` : 'Base (none scanned yet)',
    },
    { label: 'Headcount', value: `${sos.headcount} ${sos.headcount === 1 ? 'hiker' : 'hikers'}` },
    {
      label: 'Battery',
      value: sos.batteryPct !== null ? `${Math.round(sos.batteryPct)}%` : 'Unknown',
    },
    { label: 'Saved', value: formatIsoTime24h(sos.triggeredAt) },
  ];

  return (
    <ScrollView contentContainerStyle={styles.savedBody} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
        {delivered ? 'SOS sent' : 'SOS saved'}
      </Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{where}</Text>

      {delivered ? (
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
          Delivered to coordinators. This is not a dispatch confirmation. Keep trying local rescue
          if you can.
        </Text>
      ) : (
        <View
          style={[
            styles.queued,
            {
              borderColor: EscalationColors.red.border,
              backgroundColor: EscalationColors.red.surface,
            },
          ]}
          accessibilityRole="alert"
        >
          <CloudOff size={20} color={palette.textPrimary} />
          <Text style={[styles.queuedText, { color: palette.textPrimary }]}>
            {online
              ? 'Sending now…'
              : 'No signal. The SOS is queued on this phone and sends as soon as there is signal.'}
          </Text>
        </View>
      )}

      <GlassCard padding={18}>
        {rows.map((r, i) => (
          <View
            key={r.label}
            style={[
              styles.row,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>{r.label}</Text>
            <Text style={[styles.rowValue, { color: palette.textPrimary }]}>{r.value}</Text>
          </View>
        ))}
      </GlassCard>

      <GlassButton label="Back to trip" onPress={onDone} />
      <GlassButton
        label="Cancel SOS · false alarm"
        variant="ghost"
        onPress={onCancelSos}
        accessibilityHint="Asks for confirmation before cancelling"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  badgeText: { fontSize: 16, fontWeight: '700' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 14,
  },
  title: { fontSize: 30, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 },
  subtitle: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  disclaimer: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 28,
    paddingBottom: 12,
  },
  savedBody: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 },
  queued: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: 14,
  },
  queuedText: { flex: 1, fontSize: 15, lineHeight: 21 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  rowLabel: { fontSize: 15 },
  rowValue: { fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
