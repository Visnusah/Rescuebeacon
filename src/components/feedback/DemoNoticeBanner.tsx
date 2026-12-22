import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, Radii } from '@/core/theme/tokens';

export type NoticeTone = 'info' | 'error' | 'success';

interface DemoNoticeBannerProps {
  tone?: NoticeTone;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function DemoNoticeBanner({
  tone = 'info',
  title,
  subtitle,
  actionLabel,
  onAction,
}: DemoNoticeBannerProps) {
  const { palette } = useAppTheme();

  const colors =
    tone === 'error'
      ? {
          bg: palette.dangerSoft,
          border: palette.danger,
          icon: palette.danger,
        }
      : tone === 'success'
        ? {
            bg: EscalationColors.green.surface,
            border: EscalationColors.green.border,
            icon: EscalationColors.green.solid,
          }
        : {
            bg: palette.surfaceInput,
            border: palette.borderSubtle,
            icon: palette.accent,
          };

  const Icon =
    tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
        },
      ]}
    >
      <Icon size={18} color={colors.icon} />
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={() => {
            void safeHaptics.tap();
            onAction();
          }}
          style={({ pressed }) => [
            styles.actionChip,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: palette.textPrimary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
