import { CameraView, type BarcodeScanningResult } from 'expo-camera';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { QrGlyph } from '@/components/illustrations/TrekIllustrations';
import { GlassCard } from '@/components/layout/GlassCard';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface QrScannerPanelProps {
  /** Render the live camera (permission granted on a real device) */
  cameraActive: boolean;
  torchOn: boolean;
  /** Ignore barcode events (e.g. while a scan is being resolved) */
  paused: boolean;
  hint: string;
  onScanned: (data: string) => void;
}

const FRAME = 200;
const CORNER = 30;

/**
 * Base/checkpoint QR viewfinder. With `cameraActive` it hosts expo-camera's CameraView;
 * otherwise it renders the designed placeholder (simulator / denied permission).
 * Duplicate barcode events are de-bounced here so parents receive one payload per scan.
 */
export function QrScannerPanel({ cameraActive, torchOn, paused, hint, onScanned }: QrScannerPanelProps) {
  const { palette, reduceMotion } = useAppTheme();
  const sweep = useSharedValue(0.5);
  const lastRef = useRef<{ data: string; at: number } | null>(null);

  useEffect(() => {
    if (reduceMotion) {
      sweep.value = 0.5;
      return;
    }
    sweep.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [reduceMotion, sweep]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (sweep.value - 0.5) * (FRAME - 24) }],
  }));

  const handleBarcode = (result: BarcodeScanningResult) => {
    if (paused || !result.data) return;
    const now = Date.now();
    const last = lastRef.current;
    if (last && last.data === result.data && now - last.at < 2500) return;
    lastRef.current = { data: result.data, at: now };
    onScanned(result.data);
  };

  // Over live video the corners stay white in both themes; the camera image is the backdrop.
  const cornerColor = cameraActive ? '#FFFFFF' : palette.accent;

  return (
    <GlassCard padding={0} radius={Radii.xl}>
      <View style={styles.stage}>
        {cameraActive ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={paused ? undefined : handleBarcode}
          />
        ) : null}

        <View style={styles.frame} pointerEvents="none">
          <View style={[styles.corner, styles.tl, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.tr, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.bl, { borderColor: cornerColor }]} />
          <View style={[styles.corner, styles.br, { borderColor: cornerColor }]} />
          {!cameraActive ? (
            <View style={styles.glyph}>
              <QrGlyph size={64} color={palette.textMuted} />
            </View>
          ) : null}
          <Animated.View
            style={[
              styles.scanLine,
              { backgroundColor: cornerColor },
              lineStyle,
            ]}
          />
        </View>

        <View
          style={[
            styles.hintPill,
            { backgroundColor: palette.surfaceInput, borderColor: palette.borderSubtle },
          ]}
        >
          <Text style={[styles.hintText, { color: palette.textPrimary }]}>{hint}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 320,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: Radii.xl,
  },
  frame: {
    width: FRAME,
    height: FRAME,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
  },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 8 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 8 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 8 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 8 },
  glyph: {
    position: 'absolute',
    left: (FRAME - 64) / 2,
    top: (FRAME - 64) / 2,
  },
  scanLine: {
    width: FRAME - 24,
    height: 3,
    borderRadius: 2,
  },
  hintPill: {
    position: 'absolute',
    bottom: 22,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  hintText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
