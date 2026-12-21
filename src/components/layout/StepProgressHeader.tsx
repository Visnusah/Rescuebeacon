import { ArrowLeft } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';

interface StepProgressHeaderProps {
  currentStep: number;
  totalSteps: number;
  onBack: () => void;
  rightLabel?: string;
}

export function StepProgressHeader({
  currentStep,
  totalSteps,
  onBack,
  rightLabel,
}: StepProgressHeaderProps) {
  const { palette } = useAppTheme();

  const handleBack = () => {
    void safeHaptics.tap();
    onBack();
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={handleBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={({ pressed }) => [
          styles.backButton,
          {
            backgroundColor: palette.surfaceGlass,
            borderColor: palette.borderSubtle,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
        <ArrowLeft size={20} color={palette.textPrimary} strokeWidth={2.1} />
      </Pressable>

      <View style={styles.dotsRow} accessibilityLabel={`Step ${currentStep} of ${totalSteps}`}>
        {Array.from({ length: totalSteps }).map((_, idx) => {
          const active = idx + 1 === currentStep;
          return (
            <View
              key={idx}
              style={[
                styles.dot,
                {
                  width: active ? 24 : 8,
                  backgroundColor: active ? palette.accent : palette.borderStrong,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.rightSlot}>
        <Text style={[styles.stepText, { color: palette.textSecondary }]}>
          {rightLabel ?? `${currentStep} of ${totalSteps}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backButton: {
    width: TouchTargets.iconButton,
    height: TouchTargets.iconButton,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  rightSlot: {
    minWidth: 48,
    alignItems: 'flex-end',
  },
  stepText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
