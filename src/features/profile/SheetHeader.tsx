import { X } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';

interface SheetHeaderProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeLabel?: string;
}

export function SheetHeader({
  title,
  subtitle,
  onClose,
  closeLabel = 'Close without saving',
}: SheetHeaderProps) {
  const { palette, highContrast } = useAppTheme();
  const size = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      </View>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        style={({ pressed }) => [
          styles.close,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
          },
        ]}
      >
        <X size={22} color={palette.textPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  close: { alignItems: 'center', justifyContent: 'center' },
});
