import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SplashTrailGraphic } from '@/components/illustrations/SplashTrailGraphic';
import { Screen } from '@/components/layout/Screen';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { resolveStartRoute } from '@/domain/auth/startRoute';
import { useAuthStore } from '@/state/useAuthStore';

export default function SplashRoute() {
  const router = useRouter();
  const { palette, reduceMotion } = useAppTheme();
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const session = useAuthStore((s) => s.session);
  const hasUsedAccount = useAuthStore((s) => s.hasUsedAccount);
  const hasNavigatedRef = useRef(false);

  const navigateNext = () => {
    if (hasNavigatedRef.current || !isHydrated) return;
    hasNavigatedRef.current = true;

    const next = resolveStartRoute({ signedIn: Boolean(user && session), hasUsedAccount });
    router.replace(
      next === 'home'
        ? '/(app)/(tabs)'
        : next === 'login'
          ? '/(auth)/login'
          : '/(auth)/onboarding'
    );
  };

  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(navigateNext, APP_CONFIG.splash.minDisplayMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, user, session, hasUsedAccount]);

  return (
    <Screen>
      <Pressable style={styles.pressable} onPress={navigateNext}>
        <SafeAreaView style={styles.container}>
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(550)}
            style={styles.centerBlock}
          >
            <SafeWidget name="SplashTrailGraphic" silent>
              <SplashTrailGraphic />
            </SafeWidget>

            <Animated.View
              entering={reduceMotion ? undefined : FadeInDown.delay(150).duration(450)}
              style={styles.brandText}
            >
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {APP_CONFIG.appName}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                {APP_CONFIG.tagline}
              </Text>
            </Animated.View>
          </Animated.View>

          <View style={styles.footer}>
            <Text style={[styles.footerHint, { color: palette.textMuted }]}>
              Tap anywhere to continue
            </Text>
          </View>
        </SafeAreaView>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  brandText: {
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '400',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  footerHint: {
    fontSize: 12,
  },
});
