import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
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
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useAppTheme } from '@/core/theme/ThemeContext';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Matches Phase 1 — Splash.png: glowing blue/violet elevation trail A -> B -> pulsing C.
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
      <Defs>
        <SvgLinearGradient id="trailStroke" x1="0%" y1="50%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#6573FF" stopOpacity="0.6" />
          <Stop offset="55%" stopColor="#7C8BFF" stopOpacity="1" />
          <Stop offset="100%" stopColor="#B8C2FF" stopOpacity="0.95" />
        </SvgLinearGradient>
      </Defs>

      {/* Soft outer glow */}
      <Path
        d="M 18 108 L 76 74 L 116 90 L 160 56 L 198 70 L 238 30 L 268 48"
        fill="none"
        stroke="rgba(104, 118, 255, 0.25)"
        strokeWidth={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Crisp main trail */}
      <Path
        d="M 18 108 L 76 74 L 116 90 L 160 56 L 198 70 L 238 30 L 268 48"
        fill="none"
        stroke="url(#trailStroke)"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Checkpoint A */}
      <Circle cx={76} cy={74} r={5} fill="#818DFF" />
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
      <Circle cx={160} cy={56} r={5} fill="#818DFF" />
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
        stroke="#929EFF"
        strokeWidth={2}
        fill="rgba(130, 144, 255, 0.2)"
        animatedProps={pulseRingProps}
      />
      <Circle cx={238} cy={30} r={8} fill="rgba(130, 144, 255, 0.35)" />
      <Circle cx={238} cy={30} r={4.5} fill="#FFFFFF" />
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

/**
 * Matches Phase 1 Onboarding Slide 1, 2, 3 vector illustrations.
 */
export function OnboardingIllustration({ slideIndex }: { slideIndex: 0 | 1 | 2 }) {
  const { palette } = useAppTheme();
  const frameBg = palette.mode === 'dark' ? 'rgba(13, 18, 42, 0.72)' : 'rgba(235, 240, 252, 0.9)';
  const strokePrimary = palette.mode === 'dark' ? '#F4F6FF' : '#1E2749';

  return (
    <View style={[styles.illustrationBox, { backgroundColor: frameBg, borderColor: palette.borderSubtle }]}>
      {slideIndex === 0 ? (
        <Svg width={220} height={140} viewBox="0 0 220 140">
          {/* Scan cone beam */}
          <Path
            d="M 102 42 L 136 32 L 136 94 L 102 88 Z"
            fill="rgba(90, 103, 255, 0.16)"
          />
          {/* Phone */}
          <Rect
            x={42}
            y={26}
            width={58}
            height={92}
            rx={14}
            fill="rgba(255,255,255,0.03)"
            stroke={strokePrimary}
            strokeWidth={2.5}
          />
          {/* Scan laser bar */}
          <Path d="M 55 70 L 87 70" stroke={palette.accent} strokeWidth={3} strokeLinecap="round" />
          {/* Checkpoint sign post */}
          <Path d="M 157 86 L 157 116" stroke={palette.textMuted} strokeWidth={4} strokeLinecap="round" />
          <Rect
            x={133}
            y={30}
            width={48}
            height={56}
            rx={12}
            fill="rgba(90, 103, 255, 0.12)"
            stroke={palette.borderStrong}
            strokeWidth={2}
          />
          {/* 2x2 QR tiles */}
          <Rect x={144} y={43} width={10} height={10} rx={2.5} fill="#8FA0FF" />
          <Rect x={160} y={43} width={10} height={10} rx={2.5} fill="#B8C0D9" />
          <Rect x={144} y={59} width={10} height={10} rx={2.5} fill="#B8C0D9" />
          <Rect x={160} y={59} width={10} height={10} rx={2.5} fill={palette.accent} />
        </Svg>
      ) : slideIndex === 1 ? (
        <Svg width={220} height={140} viewBox="0 0 220 140">
          {/* Dashed relay arcs */}
          <Path
            d="M 56 76 Q 82 52 110 54 Q 138 56 164 74"
            fill="none"
            stroke="#7B87FF"
            strokeWidth={2.6}
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
          {/* 3 queued node cards */}
          <Rect x={34} y={56} width={34} height={48} rx={10} fill="rgba(10, 14, 30, 0.85)" stroke={palette.borderSubtle} strokeWidth={1.5} />
          <Circle cx={51} cy={80} r={4.5} fill="#7B87FF" />

          <Rect x={93} y={32} width={34} height={48} rx={10} fill="rgba(10, 14, 30, 0.85)" stroke={palette.borderSubtle} strokeWidth={1.5} />
          <Circle cx={110} cy={56} r={4.5} fill="#9BA6FF" />

          <Rect x={152} y={52} width={34} height={48} rx={10} fill="rgba(10, 14, 30, 0.85)" stroke={palette.borderSubtle} strokeWidth={1.5} />
          <Circle cx={169} cy={76} r={4.5} fill="#7B87FF" />
        </Svg>
      ) : (
        <Svg width={220} height={140} viewBox="0 0 220 140">
          {/* Full faint trail */}
          <Path
            d="M 32 104 Q 112 62 188 46"
            fill="none"
            stroke={palette.borderStrong}
            strokeWidth={3}
            strokeLinecap="round"
          />
          {/* Highlighted search segment glow */}
          <Path
            d="M 80 80 Q 116 62 142 56"
            fill="none"
            stroke="rgba(90, 103, 255, 0.35)"
            strokeWidth={12}
            strokeLinecap="round"
          />
          {/* Highlighted segment */}
          <Path
            d="M 80 80 Q 116 62 142 56"
            fill="none"
            stroke={palette.accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Circle cx={80} cy={80} r={6} fill="#7D8BFF" />
          <Circle cx={142} cy={56} r={6} fill="#FFFFFF" />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  illustrationBox: {
    width: '100%',
    height: 168,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
