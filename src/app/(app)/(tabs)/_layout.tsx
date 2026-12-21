import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { AppTabBar } from '@/features/navigation/AppTabBar';

/**
 * Floating tab shell: Trip · Group · [Start trek / Scan] · Activity · Profile.
 * `scan` is reached via the elevated center button rather than a side tab.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Trip' }} />
      <Tabs.Screen name="group" options={{ title: 'Group' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
