import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { SheetHost } from '@/components/layout/SheetHost';
import { AppTabBar } from '@/features/navigation/AppTabBar';

/**
 * Floating tab shell: Trip · Group · [Start trek / Scan] · Activity · Profile.
 * The center button opens the full-screen checkpoint scanner (`/checkpoint-scan`).
 * SheetHost wraps the tabs so bottom sheets cover the floating bar.
 */
export default function TabsLayout() {
  return (
    <SheetHost>
      <Tabs
        tabBar={(props) => <AppTabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Trip' }} />
        <Tabs.Screen name="group" options={{ title: 'Group' }} />
        <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </SheetHost>
  );
}
