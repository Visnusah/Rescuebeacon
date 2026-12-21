import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { AppTabBar } from '@/features/navigation/AppTabBar';

/**
 * Floating tab shell: Trip · Group · [Start trek / Scan] · Activity · Profile.
 * The center button opens the full-screen checkpoint scanner (`/checkpoint-scan`).
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Trip' }} />
      <Tabs.Screen name="group" options={{ title: 'Group' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
