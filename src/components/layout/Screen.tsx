import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';

/** Full-height screen on the flat theme canvas. No gradients or decoration by design. */
export function Screen({ children }: { children: ReactNode }) {
  const { palette } = useAppTheme();
  return <View style={[styles.fill, { backgroundColor: palette.canvas }]}>{children}</View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
