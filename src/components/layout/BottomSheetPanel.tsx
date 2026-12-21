import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

interface BottomSheetPanelProps {
  children: ReactNode;
  /** Pinned under the scrolling content (primary action). */
  footer?: ReactNode;
  /** Tapping the dimmed backdrop calls this; omit to make the backdrop inert. */
  onDismiss?: () => void;
  accessibilityLabel?: string;
}

/**
 * In-screen glass bottom sheet (no extra native dependency — Expo Go safe).
 * Renders a dimmed backdrop + a rounded panel with a drag handle, scrollable body
 * and a pinned footer. Mount it conditionally; it animates in/out unless reduce-motion.
 */
export function BottomSheetPanel({
  children,
  footer,
  onDismiss,
  accessibilityLabel,
}: BottomSheetPanelProps) {
  const { palette, reduceMotion } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        entering={reduceMotion ? undefined : FadeIn.duration(180)}
        exiting={reduceMotion ? undefined : FadeOut.duration(160)}
        style={[StyleSheet.absoluteFill, styles.backdrop]}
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
          entering={reduceMotion ? undefined : SlideInDown.springify().damping(22).stiffness(180)}
          exiting={reduceMotion ? undefined : SlideOutDown.duration(200)}
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.panel,
            {
              backgroundColor: palette.mode === 'dark' ? '#121733' : '#FFFFFF',
              borderColor: palette.borderStrong,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />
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
  backdrop: { backgroundColor: 'rgba(3, 5, 14, 0.55)' },
  anchor: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    maxHeight: '92%',
    borderTopLeftRadius: Radii.xl + 8,
    borderTopRightRadius: Radii.xl + 8,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, marginBottom: 8 },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, gap: 16 },
  footer: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
});
