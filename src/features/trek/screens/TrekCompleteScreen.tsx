import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { ElevationSparkline } from '@/components/illustrations/TrekIllustrations';
import { GlassButton } from '@/components/inputs/GlassButton';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeShare } from '@/core/platform/share';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';
import { buildElevationProfile } from '@/domain/builders/trekPlan.builder';
import { buildShareSummary, describeCompletion } from '@/domain/status/trekCompletion';
import { useTrekStore } from '@/state/useTrekStore';

/** Phase 5 — Trek Complete ("Back at base"), shown once after closing a trek. */
export function TrekCompleteScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const completion = useTrekStore((s) => s.completion);
  const clearCompletion = useTrekStore((s) => s.clearCompletion);

  const done = () => {
    clearCompletion();
    // Scanner → (replace) → here, or Active Trip → (push) → here: both sit on top of the tabs.
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)');
  };

  if (!completion) {
    return (
      <AuroraBackground>
        <SafeAreaView style={[styles.flex, styles.pad]}>
          <DemoNoticeBanner
            title="No finished trek"
            subtitle="Closed treks are listed under Past treks on the Trip tab."
            actionLabel="Done"
            onAction={done}
          />
        </SafeAreaView>
      </AuroraBackground>
    );
  }

  const { summary, route } = completion;
  const viaBase = summary.closedVia === 'base_qr';
  const early = summary.status === 'returned_early';

  return (
    <AuroraBackground>
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={[styles.halo, { backgroundColor: palette.accentSoft, borderColor: palette.accentBorder }]}>
            <View style={[styles.check, { backgroundColor: palette.accent }]}>
              <Check size={40} color={palette.accentText} strokeWidth={3} />
            </View>
          </View>
          <View style={[styles.pill, { borderColor: palette.accentBorder }]}>
            <Text style={[styles.pillText, { color: palette.accent }]}>
              {early ? 'Returned early' : 'Trip closed'}
            </Text>
          </View>
          <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
            Back at base
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {viaBase ? 'Master QR scanned' : 'Closed without a base scan'} · {summary.routeName}
          </Text>

          <SafeWidget name="CompletionRouteLine" silent>
            <View style={styles.line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <ElevationSparkline profile={buildElevationProfile(route)} color={palette.accent} />
            </View>
          </SafeWidget>

          <SafeWidget name="CompletionStats">
            <GlassCard padding={22}>
              {describeCompletion(summary).map((row) => (
                <View key={row.label} style={styles.row} accessible accessibilityLabel={`${row.label}: ${row.value}`}>
                  <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>{row.label}</Text>
                  <Text style={[styles.rowValue, { color: palette.textPrimary }]}>{row.value}</Text>
                </View>
              ))}
            </GlassCard>
          </SafeWidget>

          {summary.allSafe === false ? (
            <DemoNoticeBanner
              tone="error"
              title="Not everyone is accounted for"
              subtitle="Tell the base station desk now. Split-off hikers without the app only show once they reach base."
            />
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <GlassButton label="Done" onPress={done} />
          <GlassButton
            label="Share summary"
            variant="secondary"
            onPress={() => void safeShare.text(buildShareSummary(summary), 'Trek summary')}
            accessibilityHint="Shares route, duration, checkpoints and headcount. No names or locations."
          />
        </View>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const HALO = 132;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20, justifyContent: 'center' },
  body: { flexGrow: 1, alignItems: 'stretch', padding: 24, paddingTop: 36, gap: 14 },
  halo: {
    alignSelf: 'center',
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  pill: {
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 7,
    marginTop: 8,
  },
  pillText: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 40, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 },
  subtitle: { fontSize: 16, textAlign: 'center', lineHeight: 22 },
  line: { paddingHorizontal: 40, marginVertical: 18 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
  },
  rowLabel: { fontSize: 17 },
  rowValue: { fontSize: 17, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
});
