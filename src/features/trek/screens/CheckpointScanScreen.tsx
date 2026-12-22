import { useRouter } from 'expo-router';
import { Flashlight, FlashlightOff, Keyboard, QrCode, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { ProblemCard } from '@/components/feedback/SystemStateCards';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { Screen } from '@/components/layout/Screen';
import { SheetSlot } from '@/components/layout/SheetHost';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import {
  checkpointManualCode,
  isAcceptedScan,
  nextCheckpointQrPayload,
  resolveCheckpointScan,
} from '@/domain/status/checkpointScan';
import { describeScanProblem } from '@/domain/status/systemStates';
import { getScannerMemberId, getSelfMemberId } from '@/domain/status/trekGroup';
import type { TrekStop } from '@/domain/status/trekStatus';
import { useTrekStore, type CheckInRequest } from '@/state/useTrekStore';
import { CheckInSheet } from '../components/CheckInSheet';
import { CloseTrekSheet } from '../components/CloseTrekSheet';
import { QrScannerPanel } from '../components/QrScannerPanel';
import { SplitGroupSheet } from '../components/SplitGroupSheet';
import { useQrCameraAccess } from '../hooks/useQrCameraAccess';
import { useTrekStatus } from '../hooks/useTrekStatus';

/** A foreign-route checkpoint payload so testers can see the Off-plan state in Expo Go. */
const DEMO_OFF_PLAN_PAYLOAD = 'rb:cp:rt_gosainkunda_pass:cp_demo_off_plan';

type ScannerState = 'ready' | 'off_plan' | 'denied';

interface Feedback {
  tone: 'info' | 'error';
  title: string;
  message: string;
}

interface AcceptedScan {
  stop: TrekStop;
  skipped: readonly TrekStop[];
  scannedAtMs: number;
}

/**
 * Phase 4 — Scan Screen → Scan Result & Check-in sheet → (Split Group sheet).
 * Phase 5 — the base master QR (or its code) opens the Close Trip sheet → Trek Complete.
 */
export function CheckpointScanScreen() {
  const router = useRouter();
  const { palette, highContrast } = useAppTheme();
  const live = useTrekStatus();
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const clearError = useTrekStore((s) => s.clearError);
  const submitCheckIn = useTrekStore((s) => s.submitCheckIn);
  const completeTrek = useTrekStore((s) => s.completeTrek);
  const { support, access, request } = useQrCameraAccess();

  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [accepted, setAccepted] = useState<AcceptedScan | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitIds, setSplitIds] = useState<readonly string[]>([]);
  const [closing, setClosing] = useState(false);

  const roundButton = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  const close = () => {
    clearError();
    router.back();
  };

  if (!live) {
    return (
      <Screen>
        <SafeAreaView style={styles.flex}>
          <View style={styles.emptyWrap}>
            <DemoNoticeBanner
              title="No active trek"
              subtitle="Start a trek from the Trip tab, then scan checkpoints along the way."
              actionLabel="Close"
              onAction={close}
            />
          </View>
        </SafeAreaView>
      </Screen>
    );
  }

  const { trek, signals, nowMs, actionContext } = live;
  const cameraActive = access === 'granted' && !accepted && !closing;
  const cameraBlocked = access === 'denied' || access === 'unavailable';
  const scannerState: ScannerState =
    access === 'denied' ? 'denied' : feedback?.tone === 'error' ? 'off_plan' : 'ready';
  const demoPayload = nextCheckpointQrPayload(trek);
  const nextStop = live.status.progress.next;
  const returning = live.status.progress.returning;
  const nextCode =
    nextStop && !returning ? checkpointManualCode(nextStop.checkpoint) : trek.baseStationCode;
  const basePayload = `rb:base:${trek.baseStationId}`;
  const scannerId = getScannerMemberId(trek);
  const selfId = getSelfMemberId(trek);
  const scannerName =
    scannerId && selfId && scannerId !== selfId
      ? trek.group.members.find((m) => m.id === scannerId)?.name
      : null;

  const handleScanned = (raw: string) => {
    if (accepted || closing || isBusy) return;
    clearError();
    const result = resolveCheckpointScan(trek, raw);
    if (isAcceptedScan(result)) {
      void safeHaptics.success();
      setFeedback(null);
      setTorchOn(false);
      setManualOpen(false);
      setSplitIds([]);
      setAccepted({
        stop: result.stop,
        skipped: result.kind === 'skipped_ahead' ? result.skipped : [],
        scannedAtMs: nowMs,
      });
      return;
    }
    void safeHaptics.warning();
    switch (result.kind) {
      case 'already_checked_in':
        setFeedback({
          tone: 'info',
          title: `${result.stop.label} is already checked in`,
          message: nextStop ? `Scan ${nextStop.label} next.` : 'Every checkpoint is done.',
        });
        break;
      case 'base_station':
        void safeHaptics.success();
        setFeedback(null);
        setTorchOn(false);
        setManualOpen(false);
        setClosing(true);
        break;
      default: {
        const problem = describeScanProblem(result.kind, result.message);
        setFeedback({ tone: 'error', title: problem.title, message: problem.body });
      }
    }
  };

  const closeTrip = async (membersBack: number) => {
    const ok = await completeTrek({ membersBack, closedVia: 'base_qr' }, actionContext);
    if (ok) {
      void safeHaptics.success();
      router.replace('/trek-complete');
    } else {
      void safeHaptics.error();
    }
  };

  const send = async (requestBody: CheckInRequest) => {
    const ok = await submitCheckIn(requestBody, actionContext);
    if (ok) {
      void safeHaptics.success();
      router.back();
    } else {
      void safeHaptics.error();
    }
  };

  return (
    <Screen>
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close scanner"
            style={({ pressed }) => [
              styles.round,
              {
                width: roundButton,
                height: roundButton,
                borderRadius: roundButton / 2,
                borderColor: palette.borderSubtle,
                backgroundColor: pressed ? palette.surfaceElevated : palette.surface,
              },
            ]}
          >
            <X size={24} color={palette.textPrimary} />
          </Pressable>
          <ScannerStateIndicator state={scannerState} />
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <SafeWidget name="CheckpointQrScanner">
            <QrScannerPanel
              cameraActive={cameraActive}
              torchOn={torchOn}
              paused={!!accepted || isBusy}
              hint={returning ? 'Point at the base station QR' : 'Point at the checkpoint QR'}
              onScanned={handleScanned}
            />
          </SafeWidget>

          {scannerName ? (
            <Text style={[styles.demoNote, { color: palette.textSecondary }]}>
              {scannerName} holds the scanner role. In demo mode this phone can still scan.
            </Text>
          ) : null}

          {feedback?.tone === 'error' ? (
            <ProblemCard
              title={feedback.title}
              body={feedback.message}
              actionLabel={manualOpen ? undefined : 'Enter code manually'}
              onAction={() => {
                setFeedback(null);
                setManualOpen(true);
              }}
              secondaryLabel="Scan again"
              onSecondary={() => setFeedback(null)}
            />
          ) : feedback ? (
            <DemoNoticeBanner
              title={feedback.title}
              subtitle={feedback.message}
              actionLabel="Scan again"
              onAction={() => setFeedback(null)}
            />
          ) : null}

          {access === 'denied' ? (
            <DemoNoticeBanner
              tone="error"
              title="Camera access is off"
              subtitle="Enable it in Settings or type the code printed under the QR."
              actionLabel="Settings"
              onAction={() => void Linking.openSettings().catch(() => {})}
            />
          ) : null}

          {access === 'undetermined' ? (
            <GlassButton
              label="Allow camera to scan"
              onPress={() => void request()}
              leftIcon={<QrCode size={19} color={palette.accentText} />}
            />
          ) : null}

          {cameraBlocked || access === 'granted' ? (
            <SafeWidget name="DemoCheckpointQr">
              <View style={styles.demoBox}>
                {access === 'unavailable' ? (
                  <Text style={[styles.demoNote, { color: palette.textSecondary }]}>
                    {support.reason ?? 'Camera unavailable.'} Use a demo QR below.
                  </Text>
                ) : null}
                {demoPayload ? (
                  <GlassButton
                    label={`Demo: scan ${nextStop?.label ?? 'next'} QR`}
                    variant="secondary"
                    onPress={() => handleScanned(demoPayload)}
                    leftIcon={<QrCode size={18} color={palette.textPrimary} />}
                    accessibilityHint="Simulates scanning the next checkpoint’s QR"
                  />
                ) : null}
                <GlassButton
                  label="Demo: base station QR (finish)"
                  variant={demoPayload ? 'ghost' : 'secondary'}
                  onPress={() => handleScanned(basePayload)}
                  leftIcon={
                    demoPayload ? undefined : <QrCode size={18} color={palette.textPrimary} />
                  }
                  accessibilityHint="Simulates scanning the base master QR to close the trip"
                />
                <GlassButton
                  label="Demo: off-plan QR"
                  variant="ghost"
                  onPress={() => handleScanned(DEMO_OFF_PLAN_PAYLOAD)}
                  accessibilityHint="Simulates scanning a checkpoint from another route"
                />
              </View>
            </SafeWidget>
          ) : null}

          {manualOpen ? (
            <SafeWidget name="ManualCheckpointCode">
              <View style={styles.manualBox}>
                <GlassTextInput
                  label="Checkpoint code"
                  placeholder={nextCode ?? 'LAM-01'}
                  value={manualCode}
                  onChangeText={setManualCode}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => handleScanned(manualCode)}
                />
                {nextCode ? (
                  <Text style={[styles.demoNote, { color: palette.textMuted }]}>
                    Printed under the QR. Demo: {nextStop && !returning ? nextStop.label : 'the base station'}{' '}
                    is {nextCode}.
                  </Text>
                ) : null}
                <GlassButton
                  label="Check code"
                  onPress={() => handleScanned(manualCode)}
                  disabled={!manualCode.trim()}
                />
              </View>
            </SafeWidget>
          ) : null}
        </ScrollView>

        <View style={styles.bottomBar}>
          <Pressable
            onPress={() => setTorchOn((v) => !v)}
            disabled={!cameraActive}
            accessibilityRole="button"
            accessibilityLabel={torchOn ? 'Turn torch off' : 'Turn torch on'}
            accessibilityState={{ disabled: !cameraActive, selected: torchOn }}
            style={({ pressed }) => [
              styles.round,
              {
                width: roundButton + 8,
                height: roundButton + 8,
                borderRadius: (roundButton + 8) / 2,
                borderColor: torchOn ? palette.accentBorder : palette.borderSubtle,
                backgroundColor: pressed ? palette.surfaceElevated : palette.surface,
                opacity: cameraActive ? 1 : 0.45,
              },
            ]}
          >
            {torchOn ? (
              <Flashlight size={24} color={palette.accent} />
            ) : (
              <FlashlightOff size={24} color={palette.textPrimary} />
            )}
          </Pressable>
          <GlassButton
            label="Enter code manually"
            variant="secondary"
            onPress={() => setManualOpen((v) => !v)}
            style={styles.flex}
            leftIcon={<Keyboard size={20} color={palette.textPrimary} />}
          />
        </View>
      </SafeAreaView>

      <SheetSlot>
        {accepted ? (
          <SafeWidget name="CheckInSheet">
            <CheckInSheet
              trek={trek}
              stop={accepted.stop}
              skipped={accepted.skipped}
              scannedAtMs={accepted.scannedAtMs}
              nowMs={nowMs}
              batteryPct={signals.batteryPct}
              online={signals.online}
              busy={isBusy}
              errorMessage={lastError?.message ?? null}
              splitMemberIds={splitIds}
              onOpenSplit={() => setSplitOpen(true)}
              onClearSplit={() => setSplitIds([])}
              onSend={(body) => void send(body)}
              onCancel={() => {
                clearError();
                setAccepted(null);
              }}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>

      <SheetSlot>
        {closing ? (
          <SafeWidget name="CloseTrekSheet">
            <CloseTrekSheet
              trek={trek}
              busy={isBusy}
              errorMessage={lastError?.message ?? null}
              onClose={(n) => void closeTrip(n)}
              onCancel={() => {
                clearError();
                setClosing(false);
              }}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>

      <SheetSlot>
        {accepted && splitOpen ? (
          <SafeWidget name="SplitGroupSheet">
            <SplitGroupSheet
              members={trek.group.members}
              scannerMemberId={scannerId}
              initialTurningBackIds={splitIds}
              onClose={() => setSplitOpen(false)}
              onConfirm={(ids) => {
                setSplitIds(ids);
                setSplitOpen(false);
              }}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
    </Screen>
  );
}

const STATE_LABELS: { key: ScannerState; label: string }[] = [
  { key: 'ready', label: 'Ready' },
  { key: 'off_plan', label: 'Off-plan' },
  { key: 'denied', label: 'Denied' },
];

/** Read-only scanner state (Ready / Off-plan / Denied) — mirrors the design's segment. */
function ScannerStateIndicator({ state }: { state: ScannerState }) {
  const { palette } = useAppTheme();
  const current = STATE_LABELS.find((s) => s.key === state)?.label ?? 'Ready';
  return (
    <View
      style={[
        styles.segment,
        { borderColor: palette.borderSubtle, backgroundColor: palette.surface },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Scanner state: ${current}`}
    >
      {STATE_LABELS.map((s) => {
        const active = s.key === state;
        return (
          <View
            key={s.key}
            style={[
              styles.segmentItem,
              active && {
                backgroundColor: s.key === 'ready' ? palette.accent : palette.dangerSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color: active
                    ? s.key === 'ready'
                      ? palette.accentText
                      : palette.danger
                    : palette.textSecondary,
                },
              ]}
            >
              {s.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  emptyWrap: { padding: 20 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radii.pill,
    padding: 4,
    gap: 2,
  },
  segmentItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radii.pill },
  segmentText: { fontSize: 15, fontWeight: '600' },
  body: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
  },
  demoBox: { gap: 8 },
  demoNote: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  manualBox: { gap: 10 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
});
