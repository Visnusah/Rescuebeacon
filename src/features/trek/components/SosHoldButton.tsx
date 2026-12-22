import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors } from '@/core/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const SOS_HOLD_MS = 3000;
const SIZE = 236;
const STROKE = 16;
/** Leaves room for the 14 px halo outside the ring, so the SVG edge never clips it. */
const RADIUS = SIZE / 2 - STROKE - 8;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CORE = 150;

interface SosHoldButtonProps {
  onConfirm: () => void;
  disabled?: boolean;
  /** VoiceOver can't hold: its "activate" action asks for a second confirmation instead. */
  onAccessibilityConfirm: () => void;
}

/**
 * Phase 5 — SOS Hold & Confirm. A 3 s press-and-hold ring. Completion runs on a JS
 * timer (same as HoldToConfirmButton) so it works identically with Reduce Motion;
 * the arc is visual feedback only.
 */
export function SosHoldButton({
  onConfirm,
  disabled = false,
  onAccessibilityConfirm,
}: SosHoldButtonProps) {
  const { reduceMotion, palette } = useAppTheme();
  const progress = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const red = EscalationColors.red;

  const clearTimers = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (tickRef.current) clearInterval(tickRef.current);
    timerRef.current = null;
    tickRef.current = null;
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (tickRef.current) clearInterval(tickRef.current);
    },
    []
  );

  const arcProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
  }));

  const handlePressIn = () => {
    if (disabled) return;
    void safeHaptics.warning();
    clearTimers();
    cancelAnimation(progress);
    progress.value = reduceMotion
      ? 1
      : withTiming(1, { duration: SOS_HOLD_MS, easing: Easing.linear });
    const startedAt = Date.now();
    setSecondsLeft(Math.ceil(SOS_HOLD_MS / 1000));
    tickRef.current = setInterval(() => {
      const left = Math.max(1, Math.ceil((SOS_HOLD_MS - (Date.now() - startedAt)) / 1000));
      setSecondsLeft(left);
      void safeHaptics.tap();
    }, 1000);
    timerRef.current = setTimeout(() => {
      clearTimers();
      setSecondsLeft(null);
      void safeHaptics.error();
      onConfirm();
      // If saving fails the hold screen stays up, so the ring must be ready again.
      progress.value = withTiming(0, { duration: 400 });
    }, SOS_HOLD_MS);
  };

  const handlePressOut = () => {
    if (!timerRef.current) return;
    clearTimers();
    setSecondsLeft(null);
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 220 });
  };

  const holding = secondsLeft !== null;

  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS + STROKE}
          stroke={red.surface}
          strokeWidth={14}
          fill="none"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={palette.borderStrong}
          strokeWidth={STROKE}
          fill="none"
        />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={red.solid}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          animatedProps={arcProps}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="SOS"
        accessibilityHint="Press and hold for 3 seconds to send an SOS"
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          if (!disabled) onAccessibilityConfirm();
        }}
        style={({ pressed }) => [
          styles.core,
          {
            backgroundColor: red.solid,
            transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }],
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Text style={[styles.sos, { color: red.text }]}>SOS</Text>
        <Text style={[styles.hold, { color: red.text }]}>
          {holding ? `Keep holding… ${secondsLeft}` : 'Hold 3s'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  core: {
    width: CORE,
    height: CORE,
    borderRadius: CORE / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sos: { fontSize: 30, fontWeight: '900', letterSpacing: 1 },
  hold: { fontSize: 15, fontWeight: '500' },
});
