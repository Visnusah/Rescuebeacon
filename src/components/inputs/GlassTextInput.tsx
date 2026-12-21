import { Eye, EyeOff } from 'lucide-react-native';
import React, { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';

interface GlassTextInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  isPassword?: boolean;
  rightAccessory?: ReactNode;
}

export function GlassTextInput({
  label,
  error,
  isPassword = false,
  rightAccessory,
  onFocus,
  onBlur,
  ...rest
}: GlassTextInputProps) {
  const { palette, highContrast } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const minHeight = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  const borderColor = error
    ? palette.danger
    : focused
      ? palette.accentBorder
      : palette.borderSubtle;

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      ) : null}

      <View
        style={[
          styles.inputShell,
          {
            minHeight,
            backgroundColor: focused ? palette.surfaceInputFocused : palette.surfaceInput,
            borderColor,
          },
        ]}
      >
        <TextInput
          {...rest}
          secureTextEntry={isPassword && !revealed}
          placeholderTextColor={palette.textMuted}
          selectionColor={palette.accent}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: palette.textPrimary }]}
        />

        {isPassword ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            style={styles.eyeButton}
          >
            {revealed ? (
              <EyeOff size={19} color={palette.textSecondary} />
            ) : (
              <Eye size={19} color={palette.textSecondary} />
            )}
          </Pressable>
        ) : (
          rightAccessory ?? null
        )}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 14,
  },
  eyeButton: {
    paddingLeft: 10,
    paddingVertical: 8,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
