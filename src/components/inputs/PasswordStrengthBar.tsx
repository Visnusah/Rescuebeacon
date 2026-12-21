import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors } from '@/core/theme/tokens';
import { evaluatePasswordStrength } from '@/domain/validators/auth.validators';

interface PasswordStrengthBarProps {
  password: string;
}

export function PasswordStrengthBar({ password }: PasswordStrengthBarProps) {
  const { palette } = useAppTheme();
  const strength = evaluatePasswordStrength(password);

  const activeColor =
    strength.score <= 1
      ? EscalationColors.red.solid
      : strength.score === 2
        ? EscalationColors.yellow.solid
        : palette.accent;

  return (
    <View style={styles.container}>
      <View style={styles.segmentsRow}>
        {[1, 2, 3, 4].map((segment) => (
          <View
            key={segment}
            style={[
              styles.segment,
              {
                backgroundColor:
                  strength.score >= segment ? activeColor : palette.borderSubtle,
              },
            ]}
          />
        ))}
      </View>

      {password.length > 0 ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>
          {strength.label} · {strength.length} {strength.length === 1 ? 'character' : 'characters'}
        </Text>
      ) : (
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          Use at least 8 characters with uppercase, numbers, or symbols.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    marginTop: 2,
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
  },
});
