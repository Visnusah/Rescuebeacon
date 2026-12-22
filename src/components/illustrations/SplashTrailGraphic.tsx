import React, { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Path,
  Text as SvgText,
} from 'react-native-svg';
import { useAppTheme } from '@/core/theme/ThemeContext';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Splash mark: the trail A → B → C, with C pulsing.
 */
export function SplashTrailGraphic({ width = 300, height = 130 }: { width?: number; height?: number }) {
  const { palette, reduceMotion } = useAppTheme();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0.4;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 1400, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
  }, [reduceMotion, pulse]);

  const pulseRingProps = useAnimatedProps(() => ({
    r: 10 + pulse.value * 8,
    opacity: 0.65 - pulse.value * 0.45,
  }));

  return (
    <Svg width={width} height={height} viewBox="0 0 300 130">
      {/* Trail */}
      <Path
        d="M 18 108 L 76 74 L 116 90 L 160 56 L 198 70 L 238 30 L 268 48"
        fill="none"
        stroke={palette.textPrimary}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Checkpoint A */}
      <Circle cx={76} cy={74} r={5} fill={palette.textPrimary} />
      <SvgText
        x={76}
        y={94}
        fill={palette.textSecondary}
        fontSize={11}
        fontWeight="600"
        textAnchor="middle"
      >
        A
      </SvgText>

      {/* Checkpoint B */}
      <Circle cx={160} cy={56} r={5} fill={palette.textPrimary} />
      <SvgText
        x={160}
        y={76}
        fill={palette.textSecondary}
        fontSize={11}
        fontWeight="600"
        textAnchor="middle"
      >
        B
      </SvgText>

      {/* Active Checkpoint C with pulsing halo */}
      <AnimatedCircle
        cx={238}
        cy={30}
        stroke={palette.textPrimary}
        strokeWidth={2}
        fill={palette.accentSoft}
        animatedProps={pulseRingProps}
      />
      <Circle cx={238} cy={30} r={6} fill={palette.textPrimary} />
      <SvgText
        x={238}
        y={52}
        fill={palette.textSecondary}
        fontSize={11}
        fontWeight="600"
        textAnchor="middle"
      >
        C
      </SvgText>
    </Svg>
  );
}
