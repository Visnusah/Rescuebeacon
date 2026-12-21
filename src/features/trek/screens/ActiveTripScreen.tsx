import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { formatSegmentLabel } from '@/domain/status/trekStatus';
import { useTrekStore } from '@/state/useTrekStore';
import {
  GroupSyncRow,
  LinkRow,
  NextCheckpointCard,
  SearchZoneCard,
  SignalBanners,
  SosPillButton,
  StatusHeroCard,
  StatusPillButton,
} from '../components/ActiveTripCards';
import { DemoStatusControls } from '../components/DemoStatusControls';
import { useTrekStatus } from '../hooks/useTrekStatus';

const DEMO_LOW_BATTERY_PCT = 18;

/**
 * Phase 3 — Active Trip. One screen, four escalation states (green / yellow / orange / red),
 * always showing the current colour and the next expected action.
 */
export function ActiveTripScreen() {
  const router = useRouter();
  const live = useTrekStatus();
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const demo = useTrekStore((s) => s.demo);
  const clearError = useTrekStore((s) => s.clearError);
  const sendStatusPing = useTrekStore((s) => s.sendStatusPing);
  const raiseSos = useTrekStore((s) => s.raiseSos);
  const cancelSos = useTrekStore((s) => s.cancelSos);
  const checkInAtNextCheckpoint = useTrekStore((s) => s.checkInAtNextCheckpoint);
  const endActiveTrek = useTrekStore((s) => s.endActiveTrek);
  const advanceDemoClock = useTrekStore((s) => s.advanceDemoClock);
  const setDemoNow = useTrekStore((s) => s.setDemoNow);
  const resetDemoClock = useTrekStore((s) => s.resetDemoClock);
  const setDemoOffline = useTrekStore((s) => s.setDemoOffline);
  const setDemoBatteryOverride = useTrekStore((s) => s.setDemoBatteryOverride);

  if (!live) return null;
  const { trek, status, signals, nowMs, actionContext } = live;
  const isRed = status.level === 'red';
  const next = status.progress.next;

  const sendOk = async () => {
    const sent = await sendStatusPing(actionContext);
    if (sent) void safeHaptics.success();
  };

  const confirmSos = () => {
    const where = formatSegmentLabel(status.segment);
    Alert.alert(
      'Raise an SOS?',
      `RescueBeacon saves an SOS for your last known segment (${where}) and shares it with the base station and your emergency contact as soon as there is signal.\n\nIf you can, also contact local emergency services directly.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Raise SOS',
          style: 'destructive',
          onPress: () => {
            void raiseSos(actionContext).then((ok) => {
              if (ok) void safeHaptics.error();
            });
          },
        },
      ]
    );
  };

  const confirmCancelSos = () => {
    Alert.alert('Cancel this SOS?', 'Only cancel if everyone is safe. This is a demo action.', [
      { text: 'Keep SOS', style: 'cancel' },
      { text: 'Cancel SOS', style: 'destructive', onPress: () => void cancelSos() },
    ]);
  };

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
      eyebrow={`${trek.route.name} · Plan v${trek.itinerary.version}`}
      title="Active trek"
      aboveHeader={
        <SafeWidget name="SignalBanners" silent>
          <SignalBanners online={signals.online} batteryPct={signals.batteryPct} />
        </SafeWidget>
      }
      rightAccessory={
        <StatusPillButton level={status.level} onPress={() => router.push('/trek-status')} />
      }
    >
      {lastError ? (
        <DemoNoticeBanner
          tone="error"
          title="Couldn’t save that"
          subtitle={lastError.message}
          actionLabel="Dismiss"
          onAction={clearError}
        />
      ) : null}

      <SafeWidget name="StatusHeroCard">
        <StatusHeroCard
          status={status}
          sosDelivered={trek.sos?.deliveryState === 'delivered'}
          onSendOk={() => void sendOk()}
          sendingOk={isBusy}
        />
      </SafeWidget>

      {isRed ? (
        <SafeWidget name="SearchZoneCard">
          <SearchZoneCard trek={trek} status={status} />
        </SafeWidget>
      ) : status.level !== 'orange' ? (
        <SafeWidget name="NextCheckpointCard">
          <NextCheckpointCard status={status} online={signals.online} />
        </SafeWidget>
      ) : null}

      {status.level === 'green' ? (
        <SafeWidget name="GroupSyncRow">
          <GroupSyncRow trek={trek} status={status} batteryPct={signals.batteryPct} />
        </SafeWidget>
      ) : null}

      {isRed ? null : (
        <View style={styles.sosRow}>
          <SosPillButton onPress={confirmSos} />
        </View>
      )}

      <SafeWidget name="DemoStatusControls">
        <DemoStatusControls
          nowMs={nowMs}
          clockOffsetMinutes={demo.clockOffsetMinutes}
          nextLabel={next?.label ?? null}
          forceOffline={demo.forceOffline}
          lowBatterySimulated={demo.batteryPctOverride !== null}
          sosActive={!!trek.sos}
          busy={isBusy}
          onAdvance={advanceDemoClock}
          onJumpPastEta={(minutesLate) => {
            if (next) setDemoNow(next.etaMs + minutesLate * 60_000);
          }}
          onResetClock={resetDemoClock}
          onCheckIn={() => {
            void checkInAtNextCheckpoint(actionContext).then((ok) => {
              if (ok) void safeHaptics.success();
            });
          }}
          onToggleOffline={() => setDemoOffline(!demo.forceOffline)}
          onToggleLowBattery={() =>
            setDemoBatteryOverride(demo.batteryPctOverride === null ? DEMO_LOW_BATTERY_PCT : null)
          }
          onCancelSos={confirmCancelSos}
        />
      </SafeWidget>

      <LinkRow label="End demo trek" onPress={confirmEnd} />
    </TabScreenScaffold>
  );
}

const styles = StyleSheet.create({
  sosRow: {
    flexDirection: 'row',
  },
});
