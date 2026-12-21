import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { StepProgressHeader } from '@/components/layout/StepProgressHeader';
import { useAppTheme } from '@/core/theme/ThemeContext';

export const START_TREK_TOTAL_STEPS = 5;

interface StartTrekStepLayoutProps {
  step: number;
  onBack: () => void;
  title: string;
  subtitle: string;
  /** Rendered to the right of the title (e.g. the "Plan v1" pill) */
  titleAccessory?: ReactNode;
  /** Center the title block (Step 1 design) */
  centeredTitle?: boolean;
  children: ReactNode;
  /** Pinned bottom CTA area — stays reachable by thumb (Fitts's Law). */
  footer: ReactNode;
}

export function StartTrekStepLayout({
  step,
  onBack,
  title,
  subtitle,
  titleAccessory,
  centeredTitle = false,
  children,
  footer,
}: StartTrekStepLayoutProps) {
  const { palette } = useAppTheme();

  return (
    <AuroraBackground>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.headerWrap}>
            <StepProgressHeader
              currentStep={step}
              totalSteps={START_TREK_TOTAL_STEPS}
              onBack={onBack}
            />
          </View>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.titleRow, centeredTitle && styles.titleRowCentered]}>
              <View style={[styles.flex, centeredTitle && styles.centerText]}>
                <Text
                  style={[
                    styles.title,
                    { color: palette.textPrimary },
                    centeredTitle && styles.textCenter,
                  ]}
                  accessibilityRole="header"
                >
                  {title}
                </Text>
                <Text
                  style={[
                    styles.subtitle,
                    { color: palette.textSecondary },
                    centeredTitle && styles.textCenter,
                  ]}
                >
                  {subtitle}
                </Text>
              </View>
              {titleAccessory ?? null}
            </View>
            {children}
          </ScrollView>
          <View style={styles.footer}>{footer}</View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  titleRowCentered: {
    justifyContent: 'center',
  },
  centerText: {
    alignItems: 'center',
  },
  textCenter: {
    textAlign: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 15.5,
    lineHeight: 21,
    marginTop: 6,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
});
