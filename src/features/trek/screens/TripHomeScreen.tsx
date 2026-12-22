import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { ThemeToggle } from '@/components/inputs/ThemeToggle';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';
import { PastTrekList, ReadinessTiles, ReadyToTrekCard } from '../components/TripCards';
import { useDeviceSignals } from '../hooks/useTrekStatus';
import { ActiveTripScreen } from './ActiveTripScreen';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Trip tab — Phase 3 Active Trip when a trek is running, else the Phase 2 empty state. */
export function TripHomeScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const activeTrek = useTrekStore((s) => s.activeTrek);
  const pastTreks = useTrekStore((s) => s.pastTreks);
  const isHydrating = useTrekStore((s) => s.isHydrating);
  const hydratedForUserId = useTrekStore((s) => s.hydratedForUserId);
  const lastError = useTrekStore((s) => s.lastError);
  const hydrate = useTrekStore((s) => s.hydrate);
  const signals = useDeviceSignals();

  if (activeTrek) {
    return (
      <SafeWidget name="ActiveTripScreen">
        <ActiveTripScreen />
      </SafeWidget>
    );
  }

  const firstName = user?.fullName.split(' ')[0] ?? 'Traveler';
  const loading = isHydrating && hydratedForUserId === null;

  return (
    <TabScreenScaffold
      eyebrow="Standby · Base"
      title={`${greetingFor(new Date().getHours())},\n${firstName}`}
      rightAccessory={<ThemeToggle />}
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
      ) : (
        <>
          <SafeWidget name="ReadyToTrekCard">
            <ReadyToTrekCard onStart={() => router.push('/start-trek')} />
          </SafeWidget>
          <SafeWidget name="ReadinessTiles" silent>
            <ReadinessTiles
              online={signals.online}
              hasContact={Boolean(user?.safetyProfile?.emergencyContact.phone)}
              batteryPct={signals.batteryPct}
            />
          </SafeWidget>
        </>
      )}

      <SafeWidget name="PastTrekList">
        <PastTrekList treks={pastTreks} onStartTrek={() => router.push('/start-trek')} />
      </SafeWidget>

      {!loading ? (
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
