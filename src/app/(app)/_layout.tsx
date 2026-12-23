import { Redirect, Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';

export default function AppGroupLayout() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const session = useAuthStore((s) => s.session);
  const hasUsedAccount = useAuthStore((s) => s.hasUsedAccount);
  const userId = user?.id ?? null;
  const hydrateTreks = useTrekStore((s) => s.hydrate);
  const resetTreks = useTrekStore((s) => s.reset);
  const hydratedForUserId = useTrekStore((s) => s.hydratedForUserId);

  // Load the signed-in traveler's active trek + history; clear it when the user changes.
  useEffect(() => {
    if (!userId) return;
    if (hydratedForUserId && hydratedForUserId !== userId) resetTreks();
    if (hydratedForUserId !== userId) void hydrateTreks(userId);
  }, [userId, hydratedForUserId, hydrateTreks, resetTreks]);

  if (isHydrated && (!user || !session)) {
    return <Redirect href={hasUsedAccount ? '/(auth)/login' : '/(auth)/onboarding'} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="start-trek" options={{ gestureEnabled: false }} />
      <Stack.Screen name="trek-status" options={{ presentation: 'modal' }} />
      <Stack.Screen name="checkpoint-scan" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen
        name="trek-complete"
        options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
      />
      <Stack.Screen name="component-kit" />
    </Stack>
  );
}
