import { useRouter } from 'expo-router';
import { ArrowLeft, Bug, Moon, Sun } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { StatusPill } from '@/components/feedback/StatusPill';
import { GlassButton } from '@/components/inputs/GlassButton';
import { OtpInput } from '@/components/inputs/OtpInput';
import { PasswordStrengthBar } from '@/components/inputs/PasswordStrengthBar';
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { ALTITUDE_EXPERIENCE_OPTIONS } from '@/domain/entities';

function FaultyDemoModule({ shouldCrash }: { shouldCrash: boolean }) {
  const { palette } = useAppTheme();
  if (shouldCrash) {
    throw new Error('Simulated widget failure inside FaultyDemoModule');
  }
  return (
    <GlassCard padding={18}>
      <Text style={[styles.subTitle, { color: palette.textPrimary }]}>
        Fault-Isolated Widget Healthy
      </Text>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>
        Tap below to crash ONLY this widget. Notice the rest of the screen stays intact and
        recoverable via Retry module.
      </Text>
    </GlassCard>
  );
}

export default function ComponentKitRoute() {
  const router = useRouter();
  const { palette, resolvedMode, setMode } = useAppTheme();
  const [sampleOtp, setSampleOtp] = useState('482');
  const [altitude, setAltitude] = useState(ALTITUDE_EXPERIENCE_OPTIONS[1].id);
  const [simulateCrash, setSimulateCrash] = useState(false);

  return (
    <AuroraBackground>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.iconBtn,
                { backgroundColor: palette.surfaceGlass, borderColor: palette.borderSubtle },
              ]}
            >
              <ArrowLeft size={20} color={palette.textPrimary} />
            </Pressable>

            <View style={styles.titleWrap}>
              <Text style={[styles.eyebrow, { color: palette.textSecondary }]}>
                PHASE 0 · DESIGN SYSTEM
              </Text>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                Component Kit
              </Text>
            </View>

            <Pressable
              onPress={() => setMode(resolvedMode === 'dark' ? 'light' : 'dark')}
              style={[
                styles.iconBtn,
                { backgroundColor: palette.surfaceGlass, borderColor: palette.borderSubtle },
              ]}
            >
              {resolvedMode === 'dark' ? (
                <Sun size={18} color={palette.textPrimary} />
              ) : (
                <Moon size={18} color={palette.textPrimary} />
              )}
            </Pressable>
          </View>

          <SafeWidget name="OfflineBanner">
            <OfflineBanner />
          </SafeWidget>

          <SafeWidget name="StatusPillGallery">
            <View style={styles.section}>
              <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
                StatusPill (Escalation Only)
              </Text>
              <View style={styles.pillsWrap}>
                <StatusPill level="green" />
                <StatusPill level="yellow" />
                <StatusPill level="orange" />
                <StatusPill level="red" />
              </View>
            </View>
          </SafeWidget>

          <SafeWidget name="OtpInputShowcase">
            <GlassCard padding={18}>
              <Text style={[styles.subTitle, { color: palette.textPrimary }]}>
                OtpInput · 6-digit code
              </Text>
              <View style={styles.spacer}>
                <OtpInput value={sampleOtp} onChange={setSampleOtp} />
              </View>
              <View style={styles.spacer}>
                <PasswordStrengthBar password="AlpineRidge#42" />
              </View>
            </GlassCard>
          </SafeWidget>

          <SafeWidget name="ChipsAndButtons">
            <GlassCard padding={18}>
              <Text style={[styles.subTitle, { color: palette.textPrimary }]}>
                Altitude Chips & Action Buttons
              </Text>
              <View style={styles.chipsRow}>
                {ALTITUDE_EXPERIENCE_OPTIONS.map((opt) => (
                  <SelectableChip
                    key={opt.id}
                    label={opt.label}
                    selected={altitude === opt.id}
                    onPress={() => setAltitude(opt.id)}
                  />
                ))}
              </View>
              <View style={styles.buttonsStack}>
                <GlassButton label="Primary action" onPress={() => {}} />
                <GlassButton label="Secondary glass action" variant="secondary" onPress={() => {}} />
                <GlassButton label="SOS Emergency action" variant="danger" onPress={() => {}} />
              </View>
            </GlassCard>
          </SafeWidget>

          {/* Live Fault Isolation Demo */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
              Fault Isolation Boundary Test
            </Text>
            <SafeWidget name="IsolatedDemoWidget">
              <FaultyDemoModule shouldCrash={simulateCrash} />
            </SafeWidget>
            <GlassButton
              label={simulateCrash ? 'Reset crash flag' : 'Simulate widget crash'}
              variant="secondary"
              onPress={() => setSimulateCrash((v) => !v)}
              leftIcon={<Bug size={17} color={palette.accent} />}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 36,
    gap: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  section: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  spacer: {
    marginTop: 12,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  buttonsStack: {
    gap: 10,
    marginTop: 14,
  },
});
