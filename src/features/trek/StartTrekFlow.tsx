import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassButton } from '@/components/inputs/GlassButton';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';
import { AddGroupStep } from './steps/AddGroupStep';
import { BuildPlanStep } from './steps/BuildPlanStep';
import { ChooseRouteStep } from './steps/ChooseRouteStep';
import { MasterQrStep } from './steps/MasterQrStep';
import { ReviewStartStep } from './steps/ReviewStartStep';

type Step = 1 | 2 | 3 | 4 | 5;

/**
 * Phase 2 — Start a Trek wizard (5 steps). Draft state lives in useTrekStore so a
 * crash inside one step (isolated by SafeWidget) never loses the hiker's inputs.
 */
export function StartTrekFlow() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const activeTrek = useTrekStore((s) => s.activeTrek);
  const beginDraft = useTrekStore((s) => s.beginDraft);
  const clearError = useTrekStore((s) => s.clearError);

  const [step, setStep] = useState<Step>(1);
  const [starting, setStarting] = useState(false);

  const userId = user?.id;
  const fullName = user?.fullName ?? '';
  useEffect(() => {
    if (userId) beginDraft({ userId, fullName });
    // Start a fresh draft once per visit to the wizard (not on every name change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, beginDraft]);

  const exit = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const goBack = () => {
    clearError();
    if (step === 1) exit();
    else setStep((s) => (s - 1) as Step);
  };

  const goNext = () => {
    clearError();
    setStep((s) => Math.min(5, s + 1) as Step);
  };

  // Just started from this wizard → keep a calm blank canvas while navigating away.
  if (activeTrek && starting) {
    return <AuroraBackground>{null}</AuroraBackground>;
  }

  if (activeTrek) {
    return (
      <AuroraBackground>
        <SafeAreaView style={styles.center}>
          <GlassCard padding={22}>
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              You’re already on a trek
            </Text>
            <Text style={[styles.body, { color: palette.textSecondary }]}>
              {activeTrek.route.name} is active. End it from the Trip tab before registering
              another.
            </Text>
            <View style={styles.action}>
              <GlassButton label="Back to Trip" onPress={exit} />
            </View>
          </GlassCard>
        </SafeAreaView>
      </AuroraBackground>
    );
  }

  return (
    <SafeWidget name={`StartTrekStep${step}`}>
      {step === 1 ? <MasterQrStep onBack={goBack} onNext={goNext} /> : null}
      {step === 2 ? <ChooseRouteStep onBack={goBack} onNext={goNext} /> : null}
      {step === 3 ? <BuildPlanStep onBack={goBack} onNext={goNext} /> : null}
      {step === 4 ? <AddGroupStep onBack={goBack} onNext={goNext} /> : null}
      {step === 5 ? (
        <ReviewStartStep
          onBack={goBack}
          onStarting={() => setStarting(true)}
          onStarted={() => router.dismissTo('/')}
        />
      ) : null}
    </SafeWidget>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: 8,
  },
  action: {
    marginTop: 18,
  },
});
