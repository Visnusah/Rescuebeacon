import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';

interface AuroraBackgroundProps {
  children: ReactNode;
}

function AuroraOrbs() {
  const { palette, reduceMotion } = useAppTheme();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      drift.value = 0;
      return;
    }
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 7500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 7500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reduceMotion, drift]);

  const topOrbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.value * 14 },
      { translateY: drift.value * -10 },
    ],
  }));

  const bottomOrbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.value * -16 },
      { translateY: drift.value * 12 },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.orb,
          styles.topIndigoOrb,
          { backgroundColor: palette.aurora.topIndigo },
          topOrbStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.rightVioletOrb,
          { backgroundColor: palette.aurora.rightViolet },
          topOrbStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.bottomPlumOrb,
          { backgroundColor: palette.aurora.bottomPlum },
          bottomOrbStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.bottomAmberOrb,
          { backgroundColor: palette.aurora.bottomAmber },
          bottomOrbStyle,
        ]}
      />
    </View>
  );
}

export function AuroraBackground({ children }: AuroraBackgroundProps) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: palette.canvas }]}>
      <LinearGradient
        colors={palette.aurora.base}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeWidget name="AuroraOrbs" silent>
        <AuroraOrbs />
      </SafeWidget>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  topIndigoOrb: {
    width: 340,
    height: 340,
    top: -80,
    left: -60,
  },
  rightVioletOrb: {
    width: 320,
    height: 320,
    top: '28%',
    right: -110,
  },
  bottomPlumOrb: {
    width: 300,
    height: 300,
    bottom: 60,
    left: -90,
  },
  bottomAmberOrb: {
    width: 280,
    height: 280,
    bottom: -60,
    right: -40,
  },
});
