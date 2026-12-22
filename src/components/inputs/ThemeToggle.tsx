import { Moon, Sun } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

const KNOB = 42;
const PAD = 5;

/** Sun / moon switch in the Trip header. Picks an explicit theme (Auto lives in Profile). */
export function ThemeToggle() {
  const { palette, resolvedMode, setMode, reduceMotion } = useAppTheme();
  const dark = resolvedMode === 'dark';
  const x = useSharedValue(dark ? 1 : 0);

  useEffect(() => {
    const to = dark ? 1 : 0;
    x.value = reduceMotion ? to : withTiming(to, { duration: 200 });
  }, [dark, reduceMotion, x]);

  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * KNOB }] }));

  return (
    <Pressable
      onPress={() => {
        void safeHaptics.tap();
        setMode(dark ? 'light' : 'dark');
      }}
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      accessibilityState={{ checked: dark }}
      hitSlop={6}
      style={[styles.track, { borderColor: palette.borderStrong, backgroundColor: palette.surface }]}
    >
      <Animated.View style={[styles.knob, { backgroundColor: palette.accent }, knobStyle]} />
      <View style={styles.slot}>
        <Sun size={18} color={dark ? palette.textMuted : palette.accentText} />
      </View>
      <View style={styles.slot}>
        <Moon size={18} color={dark ? palette.accentText : palette.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PAD,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  knob: {
    position: 'absolute',
    left: PAD,
    top: PAD,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
  },
  slot: { width: KNOB, height: KNOB, alignItems: 'center', justifyContent: 'center' },
});
