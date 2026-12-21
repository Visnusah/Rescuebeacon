import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, Radii, TouchTargets } from '@/core/theme/tokens';

export type GlassButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface GlassButtonProps {
  label: string;
  onPress: () => void;
  variant?: GlassButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

export function GlassButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  leftIcon,
  style,
  accessibilityHint,
}: GlassButtonProps) {
  const { palette, highContrast } = useAppTheme();
  const minHeight = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  const isDisabled = disabled || loading;

  const getColors = (pressed: boolean) => {
    switch (variant) {
      case 'primary':
        return {
          bg: pressed ? palette.accentPressed : palette.accent,
          border: palette.accentBorder,
          text: palette.accentText,
        };
      case 'danger':
        return {
          bg: pressed ? '#BD2039' : EscalationColors.red.solid,
          border: 'rgba(255,255,255,0.2)',
          text: '#FFFFFF',
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: 'transparent',
          text: palette.accent,
        };
      case 'secondary':
      default:
        return {
          bg: pressed ? palette.surfaceElevated : palette.surfaceInput,
          border: palette.borderSubtle,
          text: palette.textPrimary,
        };
    }
  };

  const handlePress = () => {
    if (isDisabled) return;
    void safeHaptics.tap();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => {
        const colors = getColors(pressed);
        return [
          styles.button,
          {
            minHeight,
            backgroundColor: colors.bg,
            borderColor: colors.border,
            borderWidth: variant === 'ghost' ? 0 : 1,
            opacity: isDisabled ? 0.5 : 1,
          },
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const colors = getColors(pressed);
        return (
          <View style={styles.content}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <>
                {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
                <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
              </>
            )}
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radii.lg,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
});
