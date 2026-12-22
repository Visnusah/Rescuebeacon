import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { OtpInput } from '@/components/inputs/OtpInput';
import { PasswordStrengthBar } from '@/components/inputs/PasswordStrengthBar';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { StepProgressHeader } from '@/components/layout/StepProgressHeader';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import type { OtpChallenge } from '@/domain/entities';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  validateEmail,
  validateOtpCode,
} from '@/domain/validators/auth.validators';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { useAuthStore } from '@/state/useAuthStore';

type ResetStep = 1 | 2 | 3;

export default function ForgotPasswordRoute() {
  const router = useRouter();
  const { palette } = useAppTheme();

  const isBusy = useAuthStore((s) => s.isBusy);
  const lastError = useAuthStore((s) => s.lastError);
  const clearError = useAuthStore((s) => s.clearError);
  const requestOtp = useAuthStore((s) => s.requestOtp);
  const verifyOtp = useAuthStore((s) => s.verifyOtp);
  const resetPassword = useAuthStore((s) => s.resetPassword);

  const [step, setStep] = useState<ResetStep>(1);
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  // Firebase mode emails a reset link: the new password is chosen on Firebase's page.
  const linkMode = APP_CONFIG.authMode === 'firebase';

  const countdown = useCountdown(APP_CONFIG.otp.resendCooldownSeconds);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const handleBack = () => {
    clearError();
    setLocalError(null);
    if (step === 1) {
      router.back();
      return;
    }
    setStep((prev) => (prev - 1) as ResetStep);
  };

  const handleRequestCode = async () => {
    clearError();
    setLocalError(null);

    const emailErr = validateEmail(email);
    if (emailErr) return setLocalError(emailErr);

    const result = await requestOtp(email, 'password_reset');
    if (!result) {
      void safeHaptics.error();
      return;
    }

    setChallenge(result);
    setOtpCode('');
    countdown.reset(APP_CONFIG.otp.resendCooldownSeconds);
    void safeHaptics.success();
    setStep(2);
  };

  const handleResend = async () => {
    if (!countdown.isReady || isBusy) return;
    clearError();
    setLocalError(null);

    const result = await requestOtp(email, 'password_reset');
    if (result) {
      setChallenge(result);
      setOtpCode('');
      countdown.reset(APP_CONFIG.otp.resendCooldownSeconds);
      void safeHaptics.success();
    }
  };

  const handleVerifyResetOtp = async () => {
    clearError();
    setLocalError(null);

    const codeErr = validateOtpCode(otpCode);
    if (codeErr) return setLocalError(codeErr);

    if (!challenge) {
      return setLocalError('Reset code session expired. Please request a new code.');
    }

    const ok = await verifyOtp({
      challengeId: challenge.challengeId,
      email,
      purpose: 'password_reset',
      code: otpCode,
    });

    if (!ok) {
      void safeHaptics.error();
      return;
    }

    void safeHaptics.success();
    setStep(3);
  };

  const handleSaveNewPassword = async () => {
    clearError();
    setLocalError(null);

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isAcceptable) {
      return setLocalError('New password must be at least 8 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setLocalError('Passwords do not match.');
    }
    if (!challenge) {
      return setLocalError('Missing verification session. Please restart.');
    }

    const ok = await resetPassword({
      email,
      challengeId: challenge.challengeId,
      newPassword,
    });

    if (!ok) {
      void safeHaptics.error();
      return;
    }

    void safeHaptics.success();
    router.replace({
      pathname: '/(auth)/login',
      params: { resetSuccess: '1', email: normalizeEmail(email) },
    });
  };

  const activeError = localError ?? lastError?.message ?? null;

  return (
    <AuroraBackground>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <StepProgressHeader
              currentStep={step}
              totalSteps={3}
              onBack={handleBack}
            />

            <SafeWidget name={`ForgotPasswordStep-${step}`}>
              <GlassCard style={styles.card} padding={22}>
                {step === 1 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Forgot password
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        {linkMode
                          ? 'Enter your account email and we will send a link to choose a new password.'
                          : 'Enter your account email and we will send a 6-digit recovery code.'}
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    <GlassTextInput
                      label="Email address"
                      value={email}
                      onChangeText={setEmail}
                      placeholder="aarav.khadka@trailmail.org"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                    />

                    {linkMode ? null : (
                      <DemoNoticeBanner
                        tone="info"
                        title="Testing with the demo account?"
                        subtitle="Use aarav.khadka@trailmail.org or any email you registered."
                        actionLabel="Use demo"
                        onAction={() => {
                          setLocalError(null);
                          setEmail('aarav.khadka@trailmail.org');
                        }}
                      />
                    )}

                    <View style={styles.ctaSpacer}>
                      <GlassButton
                        label={linkMode ? 'Send reset link' : 'Send recovery code'}
                        onPress={handleRequestCode}
                        loading={isBusy}
                      />
                    </View>
                  </View>
                ) : null}

                {step === 2 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Check your email
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        {linkMode
                          ? `If an account exists for ${normalizeEmail(email)}, a reset link is on its way. Open it, choose a new password, then log in here. Check spam if it doesn’t arrive.`
                          : `Enter the 6-digit recovery code sent to ${normalizeEmail(email)}.`}
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    {linkMode ? null : (
                      <OtpInput
                        value={otpCode}
                        onChange={(code) => {
                          setOtpCode(code);
                          if (localError) setLocalError(null);
                        }}
                      />
                    )}

                    {challenge?.demoHintCode ? (
                      <DemoNoticeBanner
                        tone="info"
                        title={`Demo reset code: ${challenge.demoHintCode}`}
                        subtitle="Offline demo mode simulates Resend recovery email."
                        actionLabel="Auto-fill"
                        onAction={() => {
                          setLocalError(null);
                          setOtpCode(challenge.demoHintCode ?? '');
                        }}
                      />
                    ) : null}

                    <View style={styles.resendRow}>
                      <Pressable
                        onPress={handleResend}
                        disabled={!countdown.isReady || isBusy}
                        hitSlop={8}
                      >
                        <Text
                          style={[
                            styles.resendText,
                            {
                              color: countdown.isReady ? palette.accent : palette.textSecondary,
                            },
                          ]}
                        >
                          {countdown.isReady
                            ? linkMode
                              ? 'Resend link'
                              : 'Resend code'
                            : `Resend available in ${countdown.formatted}`}
                        </Text>
                      </Pressable>

                      <Pressable onPress={() => setStep(1)} hitSlop={8}>
                        <Text style={[styles.changeEmailText, { color: palette.accent }]}>
                          Change email
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.ctaSpacer}>
                      {linkMode ? (
                        <GlassButton
                          label="Back to log in"
                          onPress={() =>
                            router.replace({
                              pathname: '/(auth)/login',
                              params: { email: normalizeEmail(email) },
                            })
                          }
                        />
                      ) : (
                        <GlassButton
                          label="Verify code"
                          onPress={handleVerifyResetOtp}
                          loading={isBusy}
                          disabled={otpCode.length < 6}
                        />
                      )}
                    </View>
                  </View>
                ) : null}

                {step === 3 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        New password
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        Choose a new password for {normalizeEmail(email)}.
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    <View style={styles.passwordGroup}>
                      <GlassTextInput
                        label="New password"
                        value={newPassword}
                        onChangeText={setNewPassword}
                        placeholder="At least 8 characters"
                        isPassword
                        autoCapitalize="none"
                        textContentType="newPassword"
                      />
                      <PasswordStrengthBar password={newPassword} />
                    </View>

                    <GlassTextInput
                      label="Confirm password"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Re-enter new password"
                      isPassword
                      autoCapitalize="none"
                      textContentType="newPassword"
                    />

                    <View style={styles.ctaSpacer}>
                      <GlassButton
                        label="Update password"
                        onPress={handleSaveNewPassword}
                        loading={isBusy}
                      />
                    </View>
                  </View>
                ) : null}
              </GlassCard>
            </SafeWidget>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  card: {
    width: '100%',
  },
  stepContent: {
    gap: 16,
  },
  titleBlock: {
    gap: 6,
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  passwordGroup: {
    gap: 8,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  resendText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  changeEmailText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  ctaSpacer: {
    marginTop: 16,
  },
});
