import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { ScenePanel } from '@/components/illustrations/cartoon/ScenePanel';
import { TrailWalkScene } from '@/components/illustrations/cartoon/scenes';
import { HandMark } from '@/components/illustrations/HandMark';
import { GlassButton } from '@/components/inputs/GlassButton';
import { Screen } from '@/components/layout/Screen';
import { SheetSlot } from '@/components/layout/SheetHost';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import { GoogleButton } from '@/features/auth/components/GoogleButton';
import { LoginSheet } from '@/features/auth/components/LoginSheet';
import { useAuthStore } from '@/state/useAuthStore';

/** Welcome screen. Logging in happens in a sheet over it. */
export default function LoginRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resetSuccess?: string; email?: string; open?: string }>();
  const { palette } = useAppTheme();
  const passwordWasReset = params.resetSuccess === '1';
  const [loginOpen, setLoginOpen] = useState(
    passwordWasReset || Boolean(params.email) || params.open === '1'
  );
  const lastError = useAuthStore((s) => s.lastError);
  const headline = [styles.headline, { color: palette.textPrimary }];

  return (
    <Screen>
      <SafeAreaView style={styles.safeArea}>
        <SafeWidget name="TrailWalkScene" silent>
          <ScenePanel>
            {(width) => <TrailWalkScene width={width} playing={!loginOpen} />}
          </ScenePanel>
        </SafeWidget>

        <View style={styles.copy}>
          <View style={styles.headlineRow} accessible accessibilityRole="header" accessibilityLabel="Trek far. Come home.">
            <Text style={headline}>Trek far. Come </Text>
            <HandMark kind="circle">
              <Text style={headline}>home</Text>
            </HandMark>
          </View>
          <Text style={[styles.body, { color: palette.textSecondary }]}>
            Scan each checkpoint, and people know where to look if you’re late.
          </Text>
        </View>

        <View style={styles.actions}>
          {/* While the sheet is open it shows the error itself. */}
          {lastError && !loginOpen ? (
            <DemoNoticeBanner tone="error" title={lastError.message} />
          ) : null}
          <GlassButton
            label="Create an account"
            style={styles.pill}
            onPress={() => router.push('/(auth)/register')}
          />
          <GoogleButton style={styles.pill} />
          <Pressable
            onPress={() => {
              void safeHaptics.tap();
              setLoginOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Already have an account? Log in"
            style={({ pressed }) => [styles.loginLink, pressed && styles.pressed]}
          >
            <Text style={[styles.loginText, { color: palette.textSecondary }]}>
              Already have an account?{'  '}
              <Text style={[styles.loginStrong, { color: palette.textPrimary }]}>Log in</Text>
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <SheetSlot>
        {loginOpen ? (
          <SafeWidget name="LoginSheet">
            <LoginSheet
              initialEmail={params.email ?? ''}
              passwordWasReset={passwordWasReset}
              onClose={() => setLoginOpen(false)}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  copy: { alignItems: 'center', gap: 16, paddingTop: 32, paddingBottom: 28 },
  headlineRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  headline: { fontSize: 30, lineHeight: 38, fontWeight: '700', letterSpacing: -0.8 },
  body: { fontSize: 17, lineHeight: 24, textAlign: 'center', paddingHorizontal: 12 },
  actions: { gap: 10 },
  pill: { borderRadius: Radii.pill, minHeight: 58 },
  loginLink: { minHeight: TouchTargets.minHeight, alignItems: 'center', justifyContent: 'center' },
  loginText: { fontSize: 16 },
  loginStrong: { fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
