import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { TrailStartGraphic } from '@/components/illustrations/TrekIllustrations';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';
import { ActiveTrekPreviewCard, PastTrekList, ReadyToTrekCard } from '../components/TripCards';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Trip tab — Phase 2 "No Active Trek" empty state, or the active-trek hand-off card. */
export function TripHomeScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const activeTrek = useTrekStore((s) => s.activeTrek);
  const pastTreks = useTrekStore((s) => s.pastTreks);
  const isHydrating = useTrekStore((s) => s.isHydrating);
  const hydratedForUserId = useTrekStore((s) => s.hydratedForUserId);
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const hydrate = useTrekStore((s) => s.hydrate);
  const endActiveTrek = useTrekStore((s) => s.endActiveTrek);

  const firstName = user?.fullName.split(' ')[0] ?? 'Traveler';
  const loading = isHydrating && hydratedForUserId === null;

  const confirmEnd = () => {
    Alert.alert(
      'End this demo trek?',
      'It moves to Past treks. From Phase 5, treks end with a final return scan instead.',
      [
        { text: 'Keep trekking', style: 'cancel' },
        { text: 'End trek', style: 'destructive', onPress: () => void endActiveTrek() },
      ]
    );
  };

  return (
    <TabScreenScaffold
      eyebrow={
        activeTrek ? `Trek active · Plan v${activeTrek.itinerary.version}` : 'No active trek'
      }
      title={
        activeTrek
          ? `On the trail,\n${firstName}`
          : `${greetingFor(new Date().getHours())},\n${firstName}`
      }
    >
      {lastError ? (
        <DemoNoticeBanner
          tone="error"
          title="Something went wrong"
          subtitle={lastError.message}
          actionLabel={user ? 'Retry' : undefined}
          onAction={user ? () => void hydrate(user.id) : undefined}
        />
      ) : null}

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : activeTrek ? (
        <SafeWidget name="ActiveTrekPreviewCard">
          <ActiveTrekPreviewCard
            trek={activeTrek}
            ending={isBusy}
            onScan={() => router.push('/scan')}
            onEnd={confirmEnd}
          />
        </SafeWidget>
      ) : (
        <>
          <SafeWidget name="TrailStartGraphic" silent>
            <TrailStartGraphic />
          </SafeWidget>
          <SafeWidget name="ReadyToTrekCard">
            <ReadyToTrekCard onStart={() => router.push('/start-trek')} />
          </SafeWidget>
        </>
      )}

      <SafeWidget name="PastTrekList">
        <PastTrekList treks={pastTreks} />
      </SafeWidget>

      {!activeTrek && !loading ? (
        <Text style={[styles.footnote, { color: palette.textMuted }]}>
          Demo mode · base codes SYB-01 (Syabrubesi) and KND-01 (Kande) are built in.
        </Text>
      ) : null}
    </TabScreenScaffold>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  footnote: {
    fontSize: 12,
    textAlign: 'center',
  },
});
