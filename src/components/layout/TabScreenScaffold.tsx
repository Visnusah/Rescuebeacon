import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/components/navigation/FloatingTabBar';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts } from '@/core/theme/tokens';
import { Screen } from './Screen';

interface TabScreenScaffoldProps {
  eyebrow?: string;
  title: string;
  rightAccessory?: ReactNode;
  /** Rendered above the title (e.g. offline / low-battery banners). */
  aboveHeader?: ReactNode;
  children: ReactNode;
}

/**
 * Shared layout for tab-root screens: top safe area, mono eyebrow, large title,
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
    <Screen>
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
          <View style={styles.header}>
            {/* Full width, so a long route name never competes with the accessory. */}
            {eyebrow ? (
              <Text
                style={[styles.eyebrow, { color: palette.textSecondary }]}
                numberOfLines={1}
              >
                {eyebrow}
              </Text>
            ) : null}
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text
                  style={[styles.title, { color: palette.textPrimary }]}
                  accessibilityRole="header"
                >
                  {title}
                </Text>
              </View>
              {rightAccessory ?? null}
            </View>
          </View>
          {children}
        </ScrollView>
      </SafeAreaView>
    </Screen>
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
  header: { gap: 4 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 40,
  },
});
