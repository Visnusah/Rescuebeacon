import React, { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  radius?: number;
  padding?: number;
}

/** Flat card surface shared by every screen (the name predates the minimal redesign). */
export function GlassCard({
  children,
  style,
  elevated = false,
  radius = Radii.xl,
  padding = 22,
}: GlassCardProps) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius,
          borderColor: palette.borderSubtle,
          backgroundColor: elevated ? palette.surfaceElevated : palette.surface,
        },
        style,
      ]}
    >
      <View style={{ padding }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
});
