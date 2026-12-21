import { useRouter } from 'expo-router';
import type { JSTabsProps } from 'expo-router/js-tabs';
import {
  Compass,
  QrCode,
  RotateCcwClock,
  ScanQrCode,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingTabBar, type FloatingTabItem } from '@/components/navigation/FloatingTabBar';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useTrekStore } from '@/state/useTrekStore';

type TabBarRenderProps = Parameters<NonNullable<JSTabsProps['tabBar']>>[0];

/** Route file names inside src/app/(app)/(tabs)/ */
const TAB_META: Record<string, { label: string; Icon: LucideIcon }> = {
  index: { label: 'Trip', Icon: Compass },
  group: { label: 'Group', Icon: Users },
  activity: { label: 'Activity', Icon: RotateCcwClock },
  profile: { label: 'Profile', Icon: UserRound },
};

const SIDE_TAB_ORDER = ['index', 'group', 'activity', 'profile'] as const;

/**
 * Binds the presentational FloatingTabBar to expo-router tab state + trek state.
 * Center button: "Start trek" (no active trek) → Start-a-Trek wizard; "Scan" (active) → Scan tab.
 */
export function AppTabBar({ state, emitter, navigateToTab }: TabBarRenderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hasActiveTrek = useTrekStore((s) => s.activeTrek !== null);
  const scanRoute = state.routes.find((r) => r.name === 'scan');

  const items: FloatingTabItem[] = SIDE_TAB_ORDER.flatMap((name) => {
    const index = state.routes.findIndex((r) => r.name === name);
    const route = state.routes[index];
    const meta = TAB_META[name];
    if (!route || !meta) return [];
    const focused = state.index === index;
    return [
      {
        key: route.key,
        label: meta.label,
        Icon: meta.Icon,
        focused,
        onPress: () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        },
      },
    ];
  });

  const center = hasActiveTrek
    ? {
        label: 'Scan',
        Icon: ScanQrCode,
        accessibilityHint: 'Opens checkpoint scanning',
        onPress: () => {
          if (scanRoute) navigateToTab(scanRoute.key);
        },
      }
    : {
        label: 'Start trek',
        Icon: QrCode,
        accessibilityHint: 'Scan the base master QR to register a trek',
        onPress: () => router.push('/start-trek'),
      };

  return (
    <SafeWidget name="FloatingTabBar">
      <FloatingTabBar items={items} center={center} bottomInset={insets.bottom} />
    </SafeWidget>
  );
}
