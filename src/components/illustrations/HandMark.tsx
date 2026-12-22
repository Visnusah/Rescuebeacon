import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '@/core/theme/ThemeContext';

interface HandMarkProps {
  children: ReactNode;
  kind: 'circle' | 'underline';
  /** Redraws the stroke each time this turns true. */
  active?: boolean;
}

const SHAPES = {
  circle: {
    box: '0 0 200 80',
    d: 'M 168 12 C 120 -1 34 2 14 28 C -6 56 48 76 108 75 C 164 74 200 58 193 34 C 187 13 134 4 84 9',
    inset: { left: -13, right: -13, top: -5, bottom: -7 },
  },
  underline: {
    box: '0 0 200 20',
    d: 'M 4 12 C 46 4 122 3 196 7 C 146 7 92 11 58 17',
    inset: { left: -2, right: -2, bottom: -9, height: 15 },
  },
} as const;

/** Pen stroke drawn around or under one word of a headline. */
export function HandMark({ children, kind, active = true }: HandMarkProps) {
  const { palette, reduceMotion } = useAppTheme();
  const shape = SHAPES[kind];
  const drawn = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      drawn.value = 1;
      return;
    }
    drawn.value = active
      ? withDelay(350, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }))
      : 0;
  }, [active, reduceMotion, drawn]);

  // A widening window over a finished stroke looks the same as drawing it, on every platform.
  const clip = useAnimatedStyle(() => ({ width: `${drawn.value * 100}%` }));
  const [w, setW] = React.useState(0);

  return (
    <View style={kind === 'circle' ? styles.circleRoom : null}>
      {children}
      <View
        style={[styles.mark, shape.inset]}
        pointerEvents="none"
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.clip, clip]}>
          <Svg width={w} height="100%" viewBox={shape.box} preserveAspectRatio="none">
            <Path
              d={shape.d}
              fill="none"
              stroke={palette.textPrimary}
              strokeWidth={3}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  circleRoom: { marginHorizontal: 9 },
  mark: { position: 'absolute' },
  clip: { height: '100%', overflow: 'hidden' },
});
