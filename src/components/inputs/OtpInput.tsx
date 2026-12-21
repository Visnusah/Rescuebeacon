import React, { useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface OtpInputProps {
  value: string;
  onChange: (nextCode: string) => void;
  length?: number;
  error?: string | null;
  onComplete?: (code: string) => void;
}

/**
 * Reusable 6-digit OTP input styled to match Phase 0 Component Kit & Phase 1 Verify Email.
 * Uses a single hidden TextInput overlay/focus target for native iOS SMS/Email One-Time Code autofill
 * and reliable backspace/paste handling in Expo Go.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  error,
  onComplete,
}: OtpInputProps) {
  const { palette } = useAppTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [isFocused, setIsFocused] = useState(false);

  const sanitized = value.replace(/\D/g, '').slice(0, length);

  const handleChangeText = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, length);
    if (digits.length > sanitized.length) {
      void safeHaptics.tap();
    }
    onChange(digits);
    if (digits.length === length) {
      onComplete?.(digits);
    }
  };

  const focusInput = () => {
    inputRef.current?.focus();
  };

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={focusInput}
        accessibilityRole="button"
        accessibilityLabel={`Enter ${length}-digit verification code`}
        style={styles.cellsRow}
      >
        {Array.from({ length }).map((_, index) => {
          const digit = sanitized[index] ?? '';
          const isCurrent = isFocused && index === Math.min(sanitized.length, length - 1);
          const isFilled = digit.length > 0;

          const borderColor = error
            ? palette.danger
            : isCurrent || isFilled
              ? palette.accentBorder
              : palette.borderSubtle;

          const backgroundColor = isFilled
            ? palette.surfaceInputFocused
            : palette.surfaceInput;

          return (
            <View
              key={index}
              style={[
                styles.cell,
                {
                  borderColor,
                  backgroundColor,
                },
              ]}
            >
              <Text
                style={[
                  styles.digit,
                  {
                    color: isFilled ? palette.textPrimary : palette.textMuted,
                  },
                ]}
              >
                {isFilled ? digit : '·'}
              </Text>
            </View>
          );
        })}
      </Pressable>

      {/* Hidden controlled TextInput supports paste & iOS oneTimeCode autofill cleanly */}
      <TextInput
        ref={inputRef}
        value={sanitized}
        onChangeText={handleChangeText}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        caretHidden
        style={styles.hiddenInput}
        accessibilityLabel="Verification code input"
      />

      {error ? (
        <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: 10,
  },
  cellsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  cell: {
    flex: 1,
    height: 58,
    borderRadius: Radii.md,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontSize: 22,
    fontWeight: '600',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
