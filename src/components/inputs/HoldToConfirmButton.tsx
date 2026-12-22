import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, Radii, TouchTargets } from '@/core/theme/tokens';

interface HoldToConfirmButtonProps {
  label: string;
  /** Label while the finger is down, e.g. "Keep holding…" */
  holdingLabel?: string;
  onConfirm: () => void;
  holdDurationMs?: number;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'accent' | 'danger';
  accessibilityHint?: string;
}

/**
 * Press-and-hold confirmation (error prevention for irreversible actions:
 * "Hold to start trek" now, SOS confirm in Phase 5).
 * Completion is driven by a JS timer so it behaves identically with Reduce Motion;
 * the fill animation is purely visual feedback.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = 'Keep holding…',
  onConfirm,
  holdDurationMs = 1200,
  disabled = false,
  loading = false,
  tone = 'accent',
  accessibilityHint,
}: HoldToConfirmButtonProps) {
  const { palette, highContrast, reduceMotion } = useAppTheme();
  const progress = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const isDisabled = disabled || loading;

  const base = tone === 'danger' ? EscalationColors.red.solid : palette.accent;
  const fill = tone === 'danger' ? '#FF6B80' : palette.textMuted;

  const labelColor = tone === 'danger' ? '#FFFFFF' : palette.accentText;

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handlePressIn = () => {
    if (isDisabled) return;
    void safeHaptics.tap();
    setHolding(true);
    cancelAnimation(progress);
    progress.value = reduceMotion
      ? 1
      : withTiming(1, { duration: holdDurationMs, easing: Easing.linear });
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      void safeHaptics.success();
      onConfirm();
      progress.value = withTiming(0, { duration: 250 });
    }, holdDurationMs);
  };

  const handlePressOut = () => {
    if (!timerRef.current) return;
    clearTimer();
    setHolding(false);
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 220 });
  };

  const seconds = Math.round(holdDurationMs / 100) / 10;

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint ?? `Press and hold for ${seconds} seconds`}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      // VoiceOver users can't hold — the double-tap "activate" action confirms directly.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => {
        if (!isDisabled) onConfirm();
      }}
      style={[
        styles.button,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          backgroundColor: base,
          borderColor: 'transparent',
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: fill }, fillStyle]} />
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={labelColor} />
        ) : (
          <Text style={[styles.label, { color: labelColor }]}>
            {holding ? holdingLabel : label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.55,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  label: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
