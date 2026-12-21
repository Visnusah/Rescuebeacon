import { BlurView } from 'expo-blur';
import React, { type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  radius?: number;
  intensity?: number;
  padding?: number;
}

export function GlassCard({
  children,
  style,
  elevated = false,
  radius = Radii.xl,
  intensity = 34,
  padding = 22,
}: GlassCardProps) {
  const { palette } = useAppTheme();
  const overlayColor = elevated ? palette.surfaceElevated : palette.surfaceGlass;

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderRadius: radius,
          borderColor: palette.borderSubtle,
        },
        style,
      ]}
    >
      {Platform.OS !== 'web' ? (
        <BlurView
          intensity={intensity}
          tint={palette.blurTint}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          styles.innerOverlay,
          {
            backgroundColor: overlayColor,
            padding,
            borderRadius: radius,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  innerOverlay: {
    width: '100%',
  },
});
