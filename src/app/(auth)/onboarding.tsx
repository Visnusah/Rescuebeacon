import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScenePanel } from '@/components/illustrations/cartoon/ScenePanel';
import {
  OfflineScene,
  RescueScene,
  ScanScene,
  type SceneProps,
} from '@/components/illustrations/cartoon/scenes';
import { HandMark } from '@/components/illustrations/HandMark';
import { GlassButton } from '@/components/inputs/GlassButton';
import { Screen } from '@/components/layout/Screen';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii, TouchTargets } from '@/core/theme/tokens';
import { useAuthStore } from '@/state/useAuthStore';

interface OnboardingSlide {
  readonly id: string;
  readonly Scene: (props: SceneProps) => React.JSX.Element;
  readonly eyebrow: string;
  /** First headline line, then the second with one marked word. */
  readonly lead: string;
  readonly before: string;
  readonly marked: string;
  readonly body: string;
}

const SLIDES: readonly OnboardingSlide[] = [
  {
    id: 'scan',
    Scene: ScanScene,
    eyebrow: 'On the trail',
    lead: 'Scan the QR at',
    before: 'every ',
    marked: 'checkpoint',
    body: 'One scan counts your group and updates when you should reach the next stop.',
  },
  {
    id: 'offline',
    Scene: OfflineScene,
    eyebrow: 'No signal',
    lead: 'Your logs wait',
    before: 'until you’re ',
    marked: 'back online',
    body: 'Scans are saved on your phone and sent as soon as it finds signal.',
  },
  {
    id: 'rescue',
    Scene: RescueScene,
    eyebrow: 'If you’re late',
    lead: 'Rescuers know',
    before: '',
    marked: 'where to look',
    body: 'Your last scan and your next stop mark the stretch of trail to search first.',
  },
];

export default function OnboardingRoute() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  // A horizontal list doesn't stretch its pages, so they get the measured height.
  const [pagerHeight, setPagerHeight] = useState(0);
  const isLastSlide = activeIndex === SLIDES.length - 1;

  const finish = async (openLogin: boolean) => {
    await completeOnboarding();
    router.replace(
      openLogin ? { pathname: '/(auth)/login', params: { open: '1' } } : '/(auth)/login'
    );
  };

  const goTo = (index: number) => {
    listRef.current?.scrollToIndex({ index, animated: true });
    setActiveIndex(index);
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setActiveIndex(Math.max(0, Math.min(SLIDES.length - 1, index)));
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safeArea}>
        <View
          style={styles.progress}
          accessible
          accessibilityLabel={`Page ${activeIndex + 1} of ${SLIDES.length}`}
        >
          {SLIDES.map((s, i) => (
            <ProgressSegment key={s.id} filled={i <= activeIndex} />
          ))}
        </View>

        <FlatList
          ref={listRef}
          style={styles.pager}
          data={SLIDES}
          extraData={activeIndex}
          onLayout={(e) => setPagerHeight(e.nativeEvent.layout.height)}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          renderItem={({ item, index }) => (
            <Slide slide={item} width={width} height={pagerHeight} active={index === activeIndex} />
          )}
        />

        <View style={styles.actions}>
          <GlassButton
            label={isLastSlide ? 'Get started' : 'Continue'}
            style={styles.pill}
            onPress={() => (isLastSlide ? void finish(false) : goTo(activeIndex + 1))}
          />
          <Pressable
            onPress={() => {
              void safeHaptics.tap();
              void finish(isLastSlide);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Text style={[styles.secondaryText, { color: palette.textSecondary }]}>
              {isLastSlide ? 'I already have an account' : 'Skip'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Screen>
  );
}

function ProgressSegment({ filled }: { filled: boolean }) {
  const { palette, reduceMotion } = useAppTheme();
  const fill = useSharedValue(filled ? 1 : 0);
  useEffect(() => {
    const to = filled ? 1 : 0;
    fill.value = reduceMotion ? to : withTiming(to, { duration: 420 });
  }, [filled, reduceMotion, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={[styles.segment, { backgroundColor: palette.surfaceElevated }]}>
      <Animated.View
        style={[styles.segmentFill, { backgroundColor: palette.textPrimary }, fillStyle]}
      />
    </View>
  );
}

function Slide({
  slide,
  width,
  height,
  active,
}: {
  slide: OnboardingSlide;
  width: number;
  height: number;
  active: boolean;
}) {
  const { palette } = useAppTheme();
  const { Scene } = slide;
  const headline = [styles.headline, { color: palette.textPrimary }];
  return (
    <View style={[styles.slide, { width, height }]}>
      <SafeWidget name={`Onboarding:${slide.id}`} silent>
        <ScenePanel>{(w) => <Scene width={w} playing={active} />}</ScenePanel>
      </SafeWidget>
      <View style={styles.copy}>
        <Text style={[styles.eyebrow, { color: palette.textMuted }]}>{slide.eyebrow}</Text>
        <View
          style={styles.headlineBlock}
          accessible
          accessibilityRole="header"
          accessibilityLabel={`${slide.lead} ${slide.before}${slide.marked}`}
        >
          <Text style={headline}>{slide.lead}</Text>
          <View style={styles.headlineRow}>
            {slide.before ? <Text style={headline}>{slide.before}</Text> : null}
            <HandMark kind="underline" active={active}>
              <Text style={headline}>{slide.marked}</Text>
            </HandMark>
          </View>
        </View>
        <Text style={[styles.body, { color: palette.textSecondary }]}>{slide.body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingBottom: 4 },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18 },
  segment: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  segmentFill: { height: '100%', borderRadius: 2 },
  pager: { flex: 1 },
  slide: { paddingHorizontal: 20 },
  copy: { alignItems: 'center', paddingTop: 28, paddingBottom: 26, gap: 12 },
  eyebrow: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  headlineBlock: { alignItems: 'center' },
  headlineRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  headline: { fontSize: 31, lineHeight: 38, fontWeight: '700', letterSpacing: -0.9 },
  body: { fontSize: 17, lineHeight: 24, textAlign: 'center', paddingHorizontal: 10, marginTop: 4 },
  actions: { paddingHorizontal: 20, gap: 2 },
  pill: { borderRadius: Radii.pill, minHeight: 58 },
  secondary: { minHeight: TouchTargets.minHeight, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
