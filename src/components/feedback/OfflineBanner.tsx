import { WifiOff } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from '@/components/layout/GlassCard';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface OfflineBannerProps {
  title?: string;
  message?: string;
}

export function OfflineBanner({
  title = 'Offline mode',
  message = 'Check-ins are saved and will send when signal returns.',
}: OfflineBannerProps) {
  const { palette } = useAppTheme();

  return (
    <GlassCard radius={Radii.lg} padding={14}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: palette.accentSoft }]}>
          <WifiOff size={18} color={palette.accent} />
        </View>
        <View style={styles.textCol}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
          <Text style={[styles.message, { color: palette.textSecondary }]}>{message}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  message: {
    fontSize: 12.5,
    lineHeight: 17,
  },
});
