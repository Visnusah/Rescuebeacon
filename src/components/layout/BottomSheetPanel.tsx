import React, { useEffect, type ReactNode } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';
import { SHEET_EXIT_MS, useSheetOpen } from './SheetHost';

interface BottomSheetPanelProps {
  children: ReactNode;
  /** Pinned under the scrolling content (primary action). */
  footer?: ReactNode;
  /** Backdrop tap, drag down and Android back call this; omit to keep the sheet open. */
  onDismiss?: () => void;
  accessibilityLabel?: string;
}

const OPEN_MS = 380;
/** Fast start, long settle: the curve iOS uses for its own sheets. */
const SHEET_CURVE = Easing.bezier(0.32, 0.72, 0, 1);
const CLOSE_DRAG_PX = 110;
const CLOSE_VELOCITY = 900;

/**
 * Bottom sheet: slides up over a dimmed backdrop, drags down to close, scrolls when tall.
 * Render it through <SheetSlot> so it covers the tab bar and slides out when closed.
 */
export function BottomSheetPanel({
  children,
  footer,
  onDismiss,
  accessibilityLabel,
}: BottomSheetPanelProps) {
  const { palette, reduceMotion } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const open = useSheetOpen();

  /** 0 = below the screen, 1 = resting. */
  const progress = useSharedValue(0);
  const panelHeight = useSharedValue(windowHeight);
  const drag = useSharedValue(0);

  useEffect(() => {
    const target = open ? 1 : 0;
    progress.value = reduceMotion
      ? target
      : withTiming(target, {
          duration: open ? OPEN_MS : SHEET_EXIT_MS - 20,
          easing: open ? SHEET_CURVE : Easing.in(Easing.quad),
        });
    if (open) drag.set(0);
  }, [open, reduceMotion, progress, drag]);

  useEffect(() => {
    if (!open || !onDismiss) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => sub.remove();
  }, [open, onDismiss]);

  const pan = Gesture.Pan()
    .enabled(Boolean(onDismiss) && open)
    .activeOffsetY(6)
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (onDismiss && (e.translationY > CLOSE_DRAG_PX || e.velocityY > CLOSE_VELOCITY)) {
        scheduleOnRN(onDismiss);
        return;
      }
      drag.set(withTiming(0, { duration: 220, easing: SHEET_CURVE }));
    });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * panelHeight.value + drag.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'box-none' : 'none'}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, backdropStyle]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          disabled={!onDismiss}
          accessibilityRole={onDismiss ? 'button' : undefined}
          accessibilityLabel={onDismiss ? 'Close sheet' : undefined}
        />
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.anchor}
        pointerEvents="box-none"
      >
        <Animated.View
          onLayout={(e) => {
            panelHeight.value = e.nativeEvent.layout.height;
          }}
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.panel,
            {
              backgroundColor: palette.surface,
              borderColor: palette.borderSubtle,
              paddingBottom: Math.max(insets.bottom, 16),
            },
            panelStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.handleArea}>
              <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />
            </View>
          </GestureDetector>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    maxHeight: '92%',
    borderTopLeftRadius: Radii.xl + 4,
    borderTopRightRadius: Radii.xl + 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  handleArea: { height: 32, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 40, height: 5, borderRadius: 3 },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 16 },
  footer: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
});
