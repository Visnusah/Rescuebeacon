import { Check, Lock } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface ConsentCheckboxRowProps {
  title: string;
  description: string;
  checked: boolean;
  required?: boolean;
  onToggle?: () => void;
}

export function ConsentCheckboxRow({
  title,
  description,
  checked,
  required = false,
  onToggle,
}: ConsentCheckboxRowProps) {
  const { palette } = useAppTheme();

  const handlePress = () => {
    if (required || !onToggle) return;
    void safeHaptics.tap();
    onToggle();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={required}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: required }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surfaceInput,
          borderColor: checked ? palette.borderStrong : palette.borderSubtle,
          opacity: pressed && !required ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[styles.description, { color: palette.textSecondary }]}>
          {description}
        </Text>
      </View>

      <View
        style={[
          styles.checkbox,
          {
            backgroundColor: checked ? palette.surfaceElevated : 'transparent',
            borderColor: checked ? palette.textPrimary : palette.borderStrong,
          },
        ]}
      >
        {checked ? (
          required ? (
            <View style={styles.checkedRow}>
              <Check size={14} color={palette.textPrimary} strokeWidth={2.6} />
            </View>
          ) : (
            <Check size={14} color={palette.textPrimary} strokeWidth={2.6} />
          )
        ) : required ? (
          <Lock size={12} color={palette.textMuted} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '600',
    lineHeight: 20,
  },
  description: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
