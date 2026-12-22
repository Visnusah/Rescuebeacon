import React, { createContext, useContext, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useSharedValue,
  withRepeat,
  withTiming,
  type AnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { useAppTheme } from '@/core/theme/ThemeContext';

/** Every scene is drawn on this grid; `Stage` scales it to the space it gets. */
export const STAGE_W = 320;
export const STAGE_H = 300;

export interface CartoonInk {
  readonly night: boolean;
  readonly panel: string;
  readonly line: string;
  readonly farHill: string;
  readonly nearHill: string;
  readonly snow: string;
  readonly ground: string;
  readonly groundLine: string;
  readonly cloud: string;
  readonly orb: string;
  readonly paper: string;
  readonly skin: string;
  readonly blush: string;
  readonly hair: string;
  readonly jacket: string;
  readonly jacketDark: string;
  readonly trousers: string;
  readonly boots: string;
  readonly pack: string;
  readonly wool: string;
  readonly woolDark: string;
  readonly cream: string;
}

const CHARACTER = {
  line: '#17171A',
  paper: '#FFFFFF',
  skin: '#E5B08A',
  blush: '#D98F73',
  hair: '#2B211C',
  jacket: '#5B86E5',
  jacketDark: '#3F66BE',
  trousers: '#4A4A55',
  boots: '#17171A',
  pack: '#C9A27C',
  wool: '#7C5B47',
  woolDark: '#5D4334',
  cream: '#F0DCC4',
} as const;

const DAY: CartoonInk = {
  ...CHARACTER,
  night: false,
  panel: '#ECECEF',
  farHill: '#D6D6DC',
  nearHill: '#BDBDC6',
  snow: '#FFFFFF',
  ground: '#F9F9FA',
  groundLine: '#17171A',
  cloud: '#FFFFFF',
  orb: '#FFFFFF',
};

const NIGHT: CartoonInk = {
  ...CHARACTER,
  night: true,
  trousers: '#73737F',
  panel: '#17171A',
  farHill: '#28282D',
  nearHill: '#3A3A41',
  snow: '#E9E9EE',
  ground: '#232327',
  groundLine: '#6C6C76',
  cloud: '#33333A',
  orb: '#F4F4F5',
};

/** Same cartoon, day or night to match the app theme. */
export function useCartoonInk(): CartoonInk {
  return useAppTheme().resolvedMode === 'dark' ? NIGHT : DAY;
}

/** Pixels per grid unit, for animated translations. */
const ScaleContext = createContext(1);
export function useStageScale(): number {
  return useContext(ScaleContext);
}

export function Stage({ width, children }: { width: number; children: ReactNode }) {
  const k = width / STAGE_W;
  return (
    <ScaleContext.Provider value={k}>
      <View
        style={{ width, height: STAGE_H * k }}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
    </ScaleContext.Provider>
  );
}

/**
 * One moving part. Parts are separate views so motion is a plain view transform on the UI
 * thread; animating inside one SVG would redraw the whole picture every frame.
 * `pivot` is the rotation point in grid units.
 */
export function Part({
  children,
  pivot,
  shift = 0,
  style,
}: {
  children: ReactNode;
  pivot?: readonly [number, number];
  /** Starts this many stage widths to the right (the second tile of a scrolling strip). */
  shift?: number;
  style?: AnimatedStyle<ViewStyle>;
}) {
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        pivot
          ? {
              transformOrigin: [
                `${(pivot[0] / STAGE_W) * 100}%`,
                `${(pivot[1] / STAGE_H) * 100}%`,
                0,
              ],
            }
          : null,
        shift ? { left: `${shift * 100}%`, right: `${-shift * 100}%` } : null,
        style,
      ]}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

/**
 * 0 → 1 forever. Holds still at `rest` when the scene is off screen or motion is reduced, so
 * `rest` should be a moment that explains the picture on its own.
 */
export function useLoop(durationMs: number, playing: boolean, rest = 0): SharedValue<number> {
  const { reduceMotion } = useAppTheme();
  const t = useSharedValue(rest);
  const run = playing && !reduceMotion;
  useEffect(() => {
    if (!run) {
      cancelAnimation(t);
      t.value = rest;
      return;
    }
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration: durationMs, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [run, rest, durationMs, t]);
  return t;
}
