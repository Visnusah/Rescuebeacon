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
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { Screen } from '@/components/layout/Screen';
import { StepProgressHeader } from '@/components/layout/StepProgressHeader';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import { ALTITUDE_EXPERIENCE_OPTIONS } from '@/domain/entities';
import {
  evaluatePasswordStrength,
  validateEmail,
  validateFullName,
  validateOtpCode,
  toMobile10,
  validateMobile10,
  validatePhone,
} from '@/domain/validators/auth.validators';
import { ConsentCheckboxRow } from '@/features/auth/components/ConsentCheckboxRow';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { useAuthStore } from '@/state/useAuthStore';

type RegisterStep = 1 | 2 | 3 | 4;

export default function RegisterRoute() {
  const router = useRouter();
  const { palette } = useAppTheme();

  const isBusy = useAuthStore((s) => s.isBusy);
  const lastError = useAuthStore((s) => s.lastError);
  const clearError = useAuthStore((s) => s.clearError);
  const draft = useAuthStore((s) => s.registrationDraft);
  const updateDraft = useAuthStore((s) => s.updateRegistrationDraft);
  const resetDraft = useAuthStore((s) => s.resetRegistrationDraft);
  const requestOtp = useAuthStore((s) => s.requestOtp);
  const verifyOtp = useAuthStore((s) => s.verifyOtp);
  const completeRegistration = useAuthStore((s) => s.completeRegistration);

  // A new Google account already has a name and a confirmed email: only steps 3 and 4 remain.
  const [withGoogle] = useState(draft.provider === 'google');
  const firstStep: RegisterStep = withGoogle ? 3 : 1;
  const [step, setStep] = useState<RegisterStep>(firstStep);
  const [otpCode, setOtpCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const countdown = useCountdown(APP_CONFIG.otp.resendCooldownSeconds);

  useEffect(() => {
    clearError();
    return () => {
      // Left before finishing: don't stay signed in to Google with no profile.
      const { registrationDraft, user, signOut } = useAuthStore.getState();
      if (registrationDraft.provider === 'google' && !user) void signOut();
      resetDraft();
    };
  }, [clearError, resetDraft]);

  const handleBack = () => {
    clearError();
    setLocalError(null);
    if (step === firstStep) {
      router.back();
      return;
    }
    setStep((prev) => (prev - 1) as RegisterStep);
  };

  // Step 1 -> Step 2: validate account & dispatch demo OTP
  const handleStep1Continue = async () => {
    clearError();
    setLocalError(null);

    const nameErr = validateFullName(draft.account.fullName);
    if (nameErr) return setLocalError(nameErr);

    const emailErr = validateEmail(draft.account.email);
    if (emailErr) return setLocalError(emailErr);

    const strength = evaluatePasswordStrength(draft.account.password);
    if (!strength.isAcceptable) {
      return setLocalError('Password must be at least 8 characters.');
    }

    const challenge = await requestOtp(
      draft.account.email,
      'email_verification',
      draft.account.password
    );
    if (!challenge) {
      void safeHaptics.error();
      return;
    }

    updateDraft((prev) => ({
      ...prev,
      otpChallenge: challenge,
      emailVerified: false,
    }));
    setOtpCode('');
    countdown.reset(APP_CONFIG.otp.resendCooldownSeconds);
    void safeHaptics.success();
    setStep(2);
  };

  // Firebase mode emails a verification link instead of a 6-digit code.
  const linkMode = draft.otpChallenge?.delivery === 'link';

  // Step 2 -> Step 3: verify the 6-digit code (demo) or check the link was opened (Firebase)
  const handleStep2Verify = async () => {
    clearError();
    setLocalError(null);

    if (!linkMode) {
      const formatErr = validateOtpCode(otpCode);
      if (formatErr) return setLocalError(formatErr);
    }

    if (!draft.otpChallenge) {
      return setLocalError('Verification session missing. Go back and continue again.');
    }

    const verified = await verifyOtp({
      challengeId: draft.otpChallenge.challengeId,
      email: draft.account.email,
      purpose: 'email_verification',
      code: otpCode,
    });

    if (!verified) {
      void safeHaptics.error();
      return;
    }

    updateDraft((prev) => ({ ...prev, emailVerified: true }));
    void safeHaptics.success();
    setStep(3);
  };

  const handleResendOtp = async () => {
    if (!countdown.isReady || isBusy) return;
    clearError();
    setLocalError(null);
    const challenge = await requestOtp(draft.account.email, 'email_verification');
    if (challenge) {
      updateDraft((prev) => ({ ...prev, otpChallenge: challenge }));
      setOtpCode('');
      countdown.reset(APP_CONFIG.otp.resendCooldownSeconds);
      void safeHaptics.success();
    }
  };

  // Step 3 -> Step 4: validate safety profile
  const handleStep3Continue = () => {
    clearError();
    setLocalError(null);

    const nameErr = withGoogle ? validateFullName(draft.account.fullName) : null;
    if (nameErr) return setLocalError(nameErr);

    const phoneErr = validatePhone(draft.safetyProfile.phone, 'Your phone number');
    if (phoneErr) return setLocalError(phoneErr);

    const contactName = draft.safetyProfile.emergencyContact.nameAndRelation.trim();
    if (contactName.length < 2) {
      return setLocalError('Please enter an emergency contact name and relation.');
    }

    const contactPhone = draft.safetyProfile.emergencyContact.phone;
    const contactPhoneErr = validateMobile10(contactPhone, 'Emergency contact mobile');
    if (contactPhoneErr) return setLocalError(contactPhoneErr);

    const contactEmailErr = validateEmail(draft.safetyProfile.emergencyContact.email);
    if (contactEmailErr) return setLocalError('Enter a valid emergency contact email.');

    updateDraft((p) => ({
      ...p,
      safetyProfile: {
        ...p.safetyProfile,
        emergencyContact: {
          ...p.safetyProfile.emergencyContact,
          phone: toMobile10(contactPhone) ?? contactPhone,
        },
      },
    }));

    void safeHaptics.tap();
    setStep(4);
  };

  // Step 4 -> Finish
  const handleCompleteSignUp = async () => {
    clearError();
    setLocalError(null);
    const ok = await completeRegistration();
    if (ok) {
      void safeHaptics.success();
      router.replace('/(app)/(tabs)');
    } else {
      void safeHaptics.error();
    }
  };

  const activeError = localError ?? lastError?.message ?? null;

  return (
    <Screen>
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
              currentStep={step - firstStep + 1}
              totalSteps={withGoogle ? 2 : 4}
              onBack={handleBack}
            />

            <SafeWidget name={`RegisterStep-${step}`}>
              <View style={styles.mainCard}>
                {step === 1 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Create your account
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        Used to link your trek logs and emergency profile.
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    <GlassTextInput
                      label="Full name"
                      value={draft.account.fullName}
                      onChangeText={(text) =>
                        updateDraft((p) => ({ ...p, account: { ...p.account, fullName: text } }))
                      }
                      placeholder="Aarav Khadka"
                      autoCapitalize="words"
                      textContentType="name"
                    />

                    <GlassTextInput
                      label="Email address"
                      value={draft.account.email}
                      onChangeText={(text) =>
                        updateDraft((p) => ({ ...p, account: { ...p.account, email: text } }))
                      }
                      placeholder="aarav.khadka@trailmail.org"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                    />

                    <View style={styles.passwordGroup}>
                      <GlassTextInput
                        label="Password"
                        value={draft.account.password}
                        onChangeText={(text) =>
                          updateDraft((p) => ({ ...p, account: { ...p.account, password: text } }))
                        }
                        placeholder="Create a strong password"
                        isPassword
                        autoCapitalize="none"
                        textContentType="newPassword"
                      />
                      <PasswordStrengthBar password={draft.account.password} />
                    </View>

                    <View style={styles.ctaSpacer}>
                      <GlassButton
                        label="Continue"
                        onPress={handleStep1Continue}
                        loading={isBusy}
                      />
                    </View>
                  </View>
                ) : null}

                {step === 2 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Verify your email
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        {linkMode
                          ? `We sent a verification link to ${draft.account.email}. Open it (check spam too), then come back and tap “I’ve verified”.`
                          : `Enter the 6-digit code sent via Resend to ${draft.account.email}.`}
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

                    {draft.otpChallenge?.demoHintCode ? (
                      <DemoNoticeBanner
                        tone="info"
                        title={`Demo OTP code: ${draft.otpChallenge.demoHintCode}`}
                        subtitle="Offline demo mode simulates Resend delivery."
                        actionLabel="Auto-fill"
                        onAction={() => {
                          setLocalError(null);
                          setOtpCode(draft.otpChallenge?.demoHintCode ?? '');
                        }}
                      />
                    ) : null}

                    <View style={styles.otpFooterRow}>
                      <Pressable
                        onPress={handleResendOtp}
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

                      <Pressable
                        onPress={() => {
                          void safeHaptics.tap();
                          setLocalError(null);
                          setStep(1);
                        }}
                        hitSlop={8}
                      >
                        <Text style={[styles.changeEmailText, { color: palette.accent }]}>
                          Change email
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.ctaSpacerLarge}>
                      <GlassButton
                        label={linkMode ? 'I’ve verified — continue' : 'Verify & continue'}
                        onPress={handleStep2Verify}
                        loading={isBusy}
                        disabled={!linkMode && otpCode.length < 6}
                      />
                    </View>
                  </View>
                ) : null}

                {step === 3 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Safety profile
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        Shared only with your emergency contact and coordinators if overdue.
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    {withGoogle ? (
                      <GlassTextInput
                        label={`Full name · ${draft.account.email}`}
                        value={draft.account.fullName}
                        onChangeText={(text) =>
                          updateDraft((p) => ({ ...p, account: { ...p.account, fullName: text } }))
                        }
                        placeholder="Aarav Khadka"
                        autoCapitalize="words"
                        textContentType="name"
                      />
                    ) : null}

                    <GlassTextInput
                      label="Your phone number"
                      value={draft.safetyProfile.phone}
                      onChangeText={(text) =>
                        updateDraft((p) => ({
                          ...p,
                          safetyProfile: { ...p.safetyProfile, phone: text },
                        }))
                      }
                      placeholder="+977 984-112-8890"
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                    />

                    <View
                      style={[
                        styles.nestedCard,
                        {
                          backgroundColor: palette.surfaceInput,
                          borderColor: palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={[styles.nestedTitle, { color: palette.textSecondary }]}>
                        Emergency contact
                      </Text>
                      <GlassTextInput
                        value={draft.safetyProfile.emergencyContact.nameAndRelation}
                        onChangeText={(text) =>
                          updateDraft((p) => ({
                            ...p,
                            safetyProfile: {
                              ...p.safetyProfile,
                              emergencyContact: {
                                ...p.safetyProfile.emergencyContact,
                                nameAndRelation: text,
                              },
                            },
                          }))
                        }
                        placeholder="Maya Khadka (Sister)"
                        autoCapitalize="words"
                      />
                      <GlassTextInput
                        value={draft.safetyProfile.emergencyContact.phone}
                        onChangeText={(text) =>
                          updateDraft((p) => ({
                            ...p,
                            safetyProfile: {
                              ...p.safetyProfile,
                              emergencyContact: {
                                ...p.safetyProfile.emergencyContact,
                                phone: text,
                              },
                            },
                          }))
                        }
                        placeholder="10-digit mobile number"
                        keyboardType="phone-pad"
                      />
                      <GlassTextInput
                        value={draft.safetyProfile.emergencyContact.email}
                        onChangeText={(text) =>
                          updateDraft((p) => ({
                            ...p,
                            safetyProfile: {
                              ...p.safetyProfile,
                              emergencyContact: {
                                ...p.safetyProfile.emergencyContact,
                                email: text,
                              },
                            },
                          }))
                        }
                        placeholder="maya.khadka@trailmail.org"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>

                    <View style={styles.altitudeSection}>
                      <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                        Altitude experience
                      </Text>
                      <View style={styles.chipsRow}>
                        {ALTITUDE_EXPERIENCE_OPTIONS.map((opt) => (
                          <SelectableChip
                            key={opt.id}
                            label={opt.label}
                            selected={draft.safetyProfile.altitudeExperience === opt.id}
                            onPress={() =>
                              updateDraft((p) => ({
                                ...p,
                                safetyProfile: {
                                  ...p.safetyProfile,
                                  altitudeExperience: opt.id,
                                },
                              }))
                            }
                          />
                        ))}
                      </View>
                    </View>

                    <View style={styles.ctaSpacer}>
                      <GlassButton label="Continue" onPress={handleStep3Continue} />
                    </View>
                  </View>
                ) : null}

                {step === 4 ? (
                  <View style={styles.stepContent}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.title, { color: palette.textPrimary }]}>
                        Privacy & consent
                      </Text>
                      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                        Choose what RescueBeacon shares during an active trek.
                      </Text>
                    </View>

                    {activeError ? (
                      <DemoNoticeBanner tone="error" title={activeError} />
                    ) : null}

                    <View style={styles.consentList}>
                      <ConsentCheckboxRow
                        title="Share checkpoint logs with ward office (Required)"
                        description="Lets local coordinators verify your last scanned segment."
                        checked={draft.consent.shareCheckpointLogsWithWard}
                        required
                      />

                      <ConsentCheckboxRow
                        title="Allow group members to see status"
                        description="Shows your check-in and ETA to your joined group."
                        checked={draft.consent.allowGroupMembersToSeeStatus}
                        onToggle={() =>
                          updateDraft((p) => ({
                            ...p,
                            consent: {
                              ...p.consent,
                              allowGroupMembersToSeeStatus:
                                !p.consent.allowGroupMembersToSeeStatus,
                            },
                          }))
                        }
                      />

                      <ConsentCheckboxRow
                        title="Include battery level in logs"
                        description="Helps coordinators tell a dead phone from a delay."
                        checked={draft.consent.includeBatteryLevelInLogs}
                        onToggle={() =>
                          updateDraft((p) => ({
                            ...p,
                            consent: {
                              ...p.consent,
                              includeBatteryLevelInLogs: !p.consent.includeBatteryLevelInLogs,
                            },
                          }))
                        }
                      />
                    </View>

                    <View
                      style={[
                        styles.sharedSummaryCard,
                        {
                          backgroundColor: palette.surfaceInput,
                          borderColor: palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={[styles.sharedHeading, { color: palette.accent }]}>
                        What gets shared
                      </Text>
                      <Text
                        style={[
                          styles.sharedBody,
                          { color: palette.textPrimary, fontFamily: Fonts.mono },
                        ]}
                      >
                        Checkpoint ID · Time · Headcount
                        {draft.consent.includeBatteryLevelInLogs ? ' · Battery %' : ''} · Plan vN
                      </Text>
                    </View>

                    <Text style={[styles.disclaimer, { color: palette.textSecondary }]}>
                      RescueBeacon helps people find you faster. It does not replace emergency
                      services.
                    </Text>

                    <View style={styles.ctaSpacer}>
                      <GlassButton
                        label="Complete sign up"
                        onPress={handleCompleteSignUp}
                        loading={isBusy}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            </SafeWidget>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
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
  mainCard: {
    width: '100%',
    paddingTop: 16,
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
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  passwordGroup: {
    gap: 8,
  },
  ctaSpacer: {
    marginTop: 10,
  },
  ctaSpacerLarge: {
    marginTop: 32,
  },
  otpFooterRow: {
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
  nestedCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  nestedTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  altitudeSection: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  consentList: {
    gap: 12,
  },
  sharedSummaryCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  sharedHeading: {
    fontSize: 13,
    fontWeight: '600',
  },
  sharedBody: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  disclaimer: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
});
