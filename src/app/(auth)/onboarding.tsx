import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingIllustration } from '@/components/illustrations/OnboardingArtwork';
import { GlassButton } from '@/components/inputs/GlassButton';
import { AuroraBackground } from '@/components/layout/AuroraBackground';
import { GlassCard } from '@/components/layout/GlassCard';
import { APP_CONFIG } from '@/core/config/env';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { useAuthStore } from '@/state/useAuthStore';

interface OnboardingSlide {
  readonly id: '0' | '1' | '2';
  readonly index: 0 | 1 | 2;
  readonly title: string;
  readonly body: string;
}

const SLIDES: readonly OnboardingSlide[] = [
  {
    id: '0',
    index: 0,
    title: 'Scan at every\ncheckpoint',
    body: "One quick QR scan confirms your group's headcount and updates your planned ETA.",
  },
  {
    id: '1',
    index: 1,
    title: 'Stay visible,\neven offline',
    body: 'Logs queue safely on your phone and show their true delivery state until signal returns.',
  },
  {
    id: '2',
    index: 2,
    title: 'Help finds you faster',
    body: "If you're overdue, coordinators know the exact trail segment between your last scan and the next.",
  },
];

export default function OnboardingRoute() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const isLastSlide = activeIndex === SLIDES.length - 1;

  const finishOnboarding = async () => {
    await completeOnboarding();
    router.replace('/(auth)/login');
  };

  const handleContinue = () => {
    if (isLastSlide) {
      void finishOnboarding();
      return;
    }
    const nextIndex = activeIndex + 1;
    listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    setActiveIndex(nextIndex);
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  return (
    <AuroraBackground>
      <SafeAreaView style={styles.safeArea}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Text style={[styles.brandName, { color: palette.textSecondary }]}>
            {APP_CONFIG.appName}
          </Text>
          <Pressable
            onPress={() => {
              void safeHaptics.tap();
              void finishOnboarding();
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
          >
            <Text style={[styles.skipText, { color: palette.textPrimary }]}>Skip</Text>
          </Pressable>
        </View>

        {/* Paged onboarding cards */}
        <View style={styles.carouselRegion}>
          <FlatList
            ref={listRef}
            data={SLIDES}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            bounces={Platform.OS === 'ios'}
            onMomentumScrollEnd={handleScrollEnd}
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            renderItem={({ item }) => (
              <View style={[styles.slidePage, { width }]}>
                <GlassCard style={styles.card} padding={22}>
                  <SafeWidget name={`OnboardingGraphic-${item.id}`} silent>
                    <OnboardingIllustration slideIndex={item.index} />
                  </SafeWidget>

                  <View style={styles.copyBlock}>
                    <Text style={[styles.slideTitle, { color: palette.textPrimary }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.slideBody, { color: palette.textSecondary }]}>
                      {item.body}
                    </Text>
                  </View>
                </GlassCard>
              </View>
            )}
          />
        </View>

        {/* Pagination dots & primary CTA */}
        <View style={styles.bottomControls}>
          <View style={styles.dotsRow}>
            {SLIDES.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <Pressable
                  key={slide.id}
                  onPress={() => {
                    listRef.current?.scrollToIndex({ index: idx, animated: true });
                    setActiveIndex(idx);
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Slide ${idx + 1}`}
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

          <GlassButton
            label={isLastSlide ? 'Get started' : 'Continue'}
            onPress={handleContinue}
          />
        </View>
      </SafeAreaView>
    </AuroraBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  brandName: {
    fontSize: 15,
    fontWeight: '600',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '500',
  },
  carouselRegion: {
    flex: 1,
    justifyContent: 'center',
  },
  slidePage: {
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  card: {
    width: '100%',
  },
  copyBlock: {
    marginTop: 26,
    marginBottom: 8,
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
  },
  slideTitle: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  slideBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  bottomControls: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    gap: 20,
    alignItems: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
});
