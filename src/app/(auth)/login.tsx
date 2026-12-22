import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScanFace } from 'lucide-react-native';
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
import { BeaconBadge } from '@/components/illustrations/BeaconBadge';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeBiometrics } from '@/core/platform/biometrics';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { validateEmail } from '@/domain/validators/auth.validators';
import { useAuthStore } from '@/state/useAuthStore';

const IS_DEMO = APP_CONFIG.authMode === 'demo';

export default function LoginRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resetSuccess?: string; email?: string }>();
  const { palette } = useAppTheme();

  const isBusy = useAuthStore((s) => s.isBusy);
  const lastError = useAuthStore((s) => s.lastError);
  const clearError = useAuthStore((s) => s.clearError);
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithBiometrics = useAuthStore((s) => s.signInWithBiometrics);

  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [biometricLabel, setBiometricLabel] = useState('Face ID');

  useEffect(() => {
    clearError();
    safeBiometrics.getAvailability().then((info) => {
      setBiometricLabel(info.label);
    });
  }, [clearError]);

  const fillDemoCredentials = () => {
    void safeHaptics.tap();
    clearError();
    setFieldErrors({});
    setEmail('aarav.khadka@trailmail.org');
    setPassword('AlpineRidge#42');
  };

  const handleLogin = async () => {
    clearError();
    const emailErr = validateEmail(email);
    const passwordErr = !password ? 'Please enter your password.' : undefined;
    if (emailErr || passwordErr) {
      void safeHaptics.warning();
      setFieldErrors({
        email: emailErr ?? undefined,
        password: passwordErr,
      });
      return;
    }

    setFieldErrors({});
    const ok = await signIn({ email, password });
    if (ok) {
      void safeHaptics.success();
      router.replace('/(app)/(tabs)');
    } else {
      void safeHaptics.error();
    }
  };

  const handleFaceId = async () => {
    clearError();
    const ok = await signInWithBiometrics();
    if (ok) {
      void safeHaptics.success();
      router.replace('/(app)/(tabs)');
    } else {
      void safeHaptics.warning();
    }
  };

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
            <View style={styles.headerBlock}>
              <SafeWidget name="BeaconBadge" silent>
                <BeaconBadge size={60} />
              </SafeWidget>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                Welcome back
              </Text>
            </View>

            {params.resetSuccess === '1' ? (
              <DemoNoticeBanner
                tone="success"
                title="Password updated"
                subtitle="Sign in with your new password to continue."
              />
            ) : null}

            <SafeWidget name="LoginFormCard">
              <GlassCard style={styles.card} padding={22}>
                <View style={styles.formGap}>
                  {lastError ? (
                    <DemoNoticeBanner tone="error" title={lastError.message} />
                  ) : null}

                  <GlassTextInput
                    label="Email"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="aarav.khadka@trailmail.org"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    error={fieldErrors.email}
                  />

                  <GlassTextInput
                    label="Password"
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (fieldErrors.password) {
                        setFieldErrors((p) => ({ ...p, password: undefined }));
                      }
                    }}
                    placeholder="Enter your password"
                    isPassword
                    autoCapitalize="none"
                    textContentType="password"
                    error={fieldErrors.password}
                  />

                  <View style={styles.actionsStack}>
                    <GlassButton
                      label="Log in"
                      onPress={handleLogin}
                      loading={isBusy}
                    />

                    {IS_DEMO ? (
                      <GlassButton
                        label={`Use ${biometricLabel}`}
                        variant="secondary"
                        onPress={handleFaceId}
                        disabled={isBusy}
                        leftIcon={<ScanFace size={19} color={palette.accent} />}
                      />
                    ) : null}
                  </View>

                  <Pressable
                    onPress={() => {
                      void safeHaptics.tap();
                      router.push('/(auth)/forgot-password');
                    }}
                    style={styles.forgotLinkWrap}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.forgotLink, { color: palette.accent }]}>
                      Forgot password
                    </Text>
                  </Pressable>
                </View>
              </GlassCard>
            </SafeWidget>

            {/* Demo quick-fill only exists in offline demo mode; real accounts never see it. */}
            {IS_DEMO ? (
              <SafeWidget name="DemoAccountHint" silent>
                <DemoNoticeBanner
                  tone="info"
                  title="Demo hiker ready"
                  subtitle="aarav.khadka@trailmail.org · AlpineRidge#42"
                  actionLabel="Fill"
                  onAction={fillDemoCredentials}
                />
              </SafeWidget>
            ) : null}

            <View style={styles.footerRow}>
              <Text style={[styles.footerText, { color: palette.textSecondary }]}>
                New to RescueBeacon?{' '}
              </Text>
              <Pressable
                onPress={() => {
                  void safeHaptics.tap();
                  router.push('/(auth)/register');
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={[styles.footerLink, { color: palette.textPrimary }]}>
                  Create account
                </Text>
              </Pressable>
            </View>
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
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 18,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 14,
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  card: {
    width: '100%',
  },
  formGap: {
    gap: 16,
  },
  actionsStack: {
    gap: 12,
    marginTop: 4,
  },
  forgotLinkWrap: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  forgotLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
