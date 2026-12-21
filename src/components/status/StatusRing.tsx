import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useAppTheme } from '@/core/theme/ThemeContext';

interface StatusRingProps {
  /** 0..1 — portion of the ring drawn in `color`, clockwise from 12 o'clock. */
  fraction: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
  accessibilityLabel?: string;
}

/**
 * Presentational progress ring used by the Active Trip status hero.
 * Colour is supplied by the caller (escalation palette) — the ring itself is status-agnostic.
 */
export function StatusRing({
  fraction,
  color,
  size = 220,
  strokeWidth = 16,
  children,
  accessibilityLabel,
}: StatusRingProps) {
  const { palette } = useAppTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  // A tiny visible arc reads better than an empty ring at 0%.
  const drawn = clamped === 0 ? 0.01 : clamped;

  return (
    <View
      style={{ width: size, height: size }}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={palette.mode === 'light' ? palette.borderStrong : palette.borderSubtle}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap={drawn >= 1 ? 'butt' : 'round'}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - drawn)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
});
