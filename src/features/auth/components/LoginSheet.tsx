import { useRouter } from 'expo-router';
import { ScanFace } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeBiometrics } from '@/core/platform/biometrics';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';
import { validateEmail } from '@/domain/validators/auth.validators';
import { useAuthStore } from '@/state/useAuthStore';
import { GoogleButton } from './GoogleButton';

const IS_DEMO = APP_CONFIG.authMode === 'demo';

interface LoginSheetProps {
  initialEmail: string;
  passwordWasReset: boolean;
  onClose: () => void;
}

/** Email + password form, slid up from the welcome screen. */
export function LoginSheet({ initialEmail, passwordWasReset, onClose }: LoginSheetProps) {
  const router = useRouter();
  const { palette } = useAppTheme();

  const isBusy = useAuthStore((s) => s.isBusy);
  const lastError = useAuthStore((s) => s.lastError);
  const clearError = useAuthStore((s) => s.clearError);
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithBiometrics = useAuthStore((s) => s.signInWithBiometrics);

  const [email, setEmail] = useState(initialEmail);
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
    <BottomSheetPanel accessibilityLabel="Log in" onDismiss={onClose}>
      <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
        Welcome back
      </Text>

      {passwordWasReset ? (
        <DemoNoticeBanner
          tone="success"
          title="Password updated"
          subtitle="Sign in with your new password to continue."
        />
      ) : null}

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

        <GoogleButton />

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
        style={({ pressed }) => [styles.forgot, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={[styles.forgotText, { color: palette.textSecondary }]}>Forgot password?</Text>
      </Pressable>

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
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  actionsStack: { gap: 10, marginTop: 4 },
  forgot: {
    alignSelf: 'center',
    minHeight: TouchTargets.minHeight,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  forgotText: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
