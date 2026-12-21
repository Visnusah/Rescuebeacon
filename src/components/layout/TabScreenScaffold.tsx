import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/components/navigation/FloatingTabBar';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { AuroraBackground } from './AuroraBackground';

interface TabScreenScaffoldProps {
  eyebrow?: string;
  title: string;
  rightAccessory?: ReactNode;
  /** Rendered above the title (e.g. offline / low-battery banners). */
  aboveHeader?: ReactNode;
  children: ReactNode;
}

/**
 * Shared layout for tab-root screens: aurora canvas, top safe area, large title,
 * and bottom padding that clears the floating tab bar.
 */
export function TabScreenScaffold({
  eyebrow,
  title,
  rightAccessory,
  aboveHeader,
  children,
}: TabScreenScaffoldProps) {
  const { palette } = useAppTheme();
  return (
    <AuroraBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {aboveHeader ?? null}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              {eyebrow ? (
                <Text style={[styles.eyebrow, { color: palette.textSecondary }]}>{eyebrow}</Text>
              ) : null}
              <Text
                style={[styles.title, { color: palette.textPrimary }]}
                accessibilityRole="header"
              >
                {title}
              </Text>
            </View>
            {rightAccessory ?? null}
          </View>
          {children}
        </ScrollView>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  eyebrow: {
    fontSize: 14,
    fontWeight: '500',
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 40,
  },
});
