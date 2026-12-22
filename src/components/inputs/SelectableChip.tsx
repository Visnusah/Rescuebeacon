import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface SelectableChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /**
   * Chips per row, all the same width, when the parent wraps. Without it chips share one row,
   * each as wide as its label needs.
   */
  columns?: number;
}

export function SelectableChip({ label, selected, onPress, columns }: SelectableChipProps) {
  const { palette } = useAppTheme();

  return (
    <Pressable
      onPress={() => {
        void safeHaptics.tap();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        { flexBasis: columns ? `${Math.floor(100 / columns) - 4}%` : 'auto' },
        {
          backgroundColor: selected ? palette.accent : palette.surfaceInput,
          borderColor: selected ? palette.accent : palette.borderSubtle,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { color: selected ? palette.accentText : palette.textPrimary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 52,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
