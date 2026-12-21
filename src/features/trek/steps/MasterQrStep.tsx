import { Flashlight, FlashlightOff, Keyboard, QrCode } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { normalizeStationCode, validateStationCode } from '@/domain/validators/trek.validators';
import { useTrekStore } from '@/state/useTrekStore';
import { QrScannerPanel } from '../components/QrScannerPanel';
import { StartTrekStepLayout } from '../components/StartTrekStepLayout';
import { useQrCameraAccess } from '../hooks/useQrCameraAccess';

interface StepProps {
  onBack: () => void;
  onNext: () => void;
}

/** Start a Trek 1 — Scan base master QR (camera, manual code, or demo fallback). */
export function MasterQrStep({ onBack, onNext }: StepProps) {
  const { palette } = useAppTheme();
  const submitBaseQr = useTrekStore((s) => s.submitBaseQr);
  const getDemoPayload = useTrekStore((s) => s.getDemoBaseQrPayload);
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const clearError = useTrekStore((s) => s.clearError);
  const { support, access, request } = useQrCameraAccess();

  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const cameraActive = access === 'granted';
  const cameraBlocked = access === 'denied' || access === 'unavailable';
  const useDemoAsPrimary = cameraBlocked || cameraActive;

  const submit = async (payload: string) => {
    if (useTrekStore.getState().isBusy) return;
    clearError();
    const ok = await submitBaseQr(payload);
    if (ok) {
      void safeHaptics.success();
      setTorchOn(false);
      onNext();
    } else {
      void safeHaptics.error();
    }
  };

  const handleManualSubmit = () => {
    const error = validateStationCode(manualCode);
    setManualError(error);
    if (!error) void submit(normalizeStationCode(manualCode));
  };

  const handlePrimary = async () => {
    if (useDemoAsPrimary) {
      await submit(getDemoPayload());
      return;
    }
    const next = await request();
    if (next !== 'granted') void safeHaptics.warning();
  };

  return (
    <StartTrekStepLayout
      step={1}
      onBack={onBack}
      centeredTitle
      title="Scan base master QR"
      subtitle="Registered at the trailhead check-in desk."
      footer={
        <>
          <View style={styles.toolRow}>
            <GlassButton
              label="Torch"
              variant="secondary"
              disabled={!cameraActive}
              onPress={() => setTorchOn((v) => !v)}
              style={styles.torch}
              leftIcon={
                torchOn ? (
                  <Flashlight size={18} color={palette.accent} />
                ) : (
                  <FlashlightOff size={18} color={palette.textPrimary} />
                )
              }
              accessibilityHint={
                cameraActive ? 'Toggles the flashlight' : 'Available once the camera is on'
              }
            />
            <GlassButton
              label="Enter code manually"
              variant="secondary"
              onPress={() => {
                setManualOpen((v) => !v);
                setManualError(null);
              }}
              style={styles.manual}
              leftIcon={<Keyboard size={18} color={palette.textPrimary} />}
            />
          </View>
          <GlassButton
            label={useDemoAsPrimary ? 'Use demo base QR' : 'Scan base QR'}
            variant={cameraActive ? 'secondary' : 'primary'}
            loading={isBusy && !manualOpen}
            onPress={() => void handlePrimary()}
            leftIcon={
              <QrCode size={19} color={cameraActive ? palette.textPrimary : palette.accentText} />
            }
            accessibilityHint={
              useDemoAsPrimary
                ? 'Simulates scanning the Syabrubesi base station QR'
                : 'Asks for camera access to scan the QR'
            }
          />
        </>
      }
    >
      <View style={styles.scannerSpacer} />
      <SafeWidget name="BaseQrScanner">
        <QrScannerPanel
          cameraActive={cameraActive}
          torchOn={torchOn}
          paused={isBusy}
          hint="Point at the base master QR"
          onScanned={(data) => void submit(data)}
        />
      </SafeWidget>

      {lastError ? (
        <DemoNoticeBanner tone="error" title="That code didn’t work" subtitle={lastError.message} />
      ) : null}

      {access === 'unavailable' ? (
        <DemoNoticeBanner
          title="Demo scan available"
          subtitle={`${support.reason ?? 'Camera unavailable.'} Tap “Use demo base QR” or enter SYB-01.`}
        />
      ) : null}

      {access === 'denied' ? (
        <DemoNoticeBanner
          tone="error"
          title="Camera access is off"
          subtitle="Enable it in Settings, enter the desk code, or use the demo base QR."
          actionLabel="Settings"
          onAction={() => void Linking.openSettings().catch(() => {})}
        />
      ) : null}

      {manualOpen ? (
        <SafeWidget name="ManualStationCode">
          <View style={styles.manualBox}>
            <GlassTextInput
              label="Base station code"
              placeholder="SYB-01"
              value={manualCode}
              onChangeText={(t) => {
                setManualCode(t);
                if (manualError) setManualError(null);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleManualSubmit}
              error={manualError}
            />
            <GlassButton
              label="Use this code"
              onPress={handleManualSubmit}
              loading={isBusy}
              disabled={manualCode.trim().length === 0}
            />
          </View>
        </SafeWidget>
      ) : null}
    </StartTrekStepLayout>
  );
}

const styles = StyleSheet.create({
  scannerSpacer: {
    height: 8,
  },
  toolRow: {
    flexDirection: 'row',
    gap: 10,
  },
  torch: {
    flex: 0.8,
    width: 'auto',
  },
  manual: {
    flex: 1.6,
    width: 'auto',
  },
  manualBox: {
    gap: 10,
  },
});
