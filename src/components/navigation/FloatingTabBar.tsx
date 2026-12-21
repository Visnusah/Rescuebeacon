import { BlurView } from 'expo-blur';
import type { LucideIcon } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';

export interface FloatingTabItem {
  readonly key: string;
  readonly label: string;
  readonly Icon: LucideIcon;
  readonly focused: boolean;
  readonly onPress: () => void;
}

export interface FloatingTabCenterAction {
  readonly label: string;
  readonly Icon: LucideIcon;
  readonly onPress: () => void;
  readonly accessibilityHint?: string;
}

interface FloatingTabBarProps {
  /** Exactly 4 items: first two render left of the center button, last two right. */
  items: readonly FloatingTabItem[];
  center: FloatingTabCenterAction;
  bottomInset: number;
}

const BAR_HEIGHT = 72;
const CENTER_SIZE = 84;

/** Bottom padding screens should reserve so content never hides under the floating bar. */
export const FLOATING_TAB_BAR_CLEARANCE = BAR_HEIGHT + 56;

/**
 * Phase 2 floating glass tab shell (Trip · Group · [Start trek / Scan] · Activity · Profile).
 * Purely presentational — routing & trek state are injected by the feature layer.
 */
export function FloatingTabBar({ items, center, bottomInset }: FloatingTabBarProps) {
  const { palette, highContrast } = useAppTheme();
  const left = items.slice(0, 2);
  const right = items.slice(2, 4);
  const CenterIcon = center.Icon;

  const renderItem = (item: FloatingTabItem) => {
    const color = item.focused ? palette.accent : palette.textSecondary;
    const Icon = item.Icon;
    return (
      <Pressable
        key={item.key}
        onPress={() => {
          void safeHaptics.tap();
          item.onPress();
        }}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: item.focused }}
        hitSlop={6}
        style={({ pressed }) => [
          styles.tab,
          { minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight },
          pressed && styles.pressed,
        ]}
      >
        <Icon size={23} color={color} strokeWidth={item.focused ? 2.3 : 2} />
        <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
          {item.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrapper, { bottom: bottomInset + 10 }]}>
      <View
        style={[
          styles.bar,
          { borderColor: palette.borderSubtle, height: BAR_HEIGHT + (highContrast ? 6 : 0) },
        ]}
      >
        {Platform.OS !== 'web' ? (
          <BlurView intensity={40} tint={palette.blurTint} style={StyleSheet.absoluteFill} />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.surfaceGlass }]} />
        <View style={styles.row}>
          <View style={styles.side}>{left.map(renderItem)}</View>
          <View style={styles.centerSpacer} />
          <View style={styles.side}>{right.map(renderItem)}</View>
        </View>
      </View>

      <Pressable
        onPress={() => {
          void safeHaptics.tap();
          center.onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={center.label}
        accessibilityHint={center.accessibilityHint}
        style={({ pressed }) => [
          styles.centerButton,
          {
            backgroundColor: pressed ? palette.accentPressed : palette.accent,
            borderColor: palette.canvas,
            shadowColor: palette.accent,
          },
        ]}
      >
        <CenterIcon size={28} color={palette.accentText} strokeWidth={2.1} />
        <Text style={[styles.centerLabel, { color: palette.accentText }]} numberOfLines={1}>
          {center.label}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    borderRadius: 36,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  side: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  centerSpacer: {
    width: CENTER_SIZE + 4,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
    minWidth: 58,
  },
  pressed: {
    opacity: 0.7,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  centerButton: {
    position: 'absolute',
    top: -24,
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  centerLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
