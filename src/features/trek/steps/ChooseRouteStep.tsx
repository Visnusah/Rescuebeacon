import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useTrekStore } from '@/state/useTrekStore';
import { RouteCard } from '../components/RouteCard';
import { StartTrekStepLayout } from '../components/StartTrekStepLayout';

interface StepProps {
  onBack: () => void;
  onNext: () => void;
}

/** Start a Trek 2 — Choose one of the routes linked to the scanned base station. */
export function ChooseRouteStep({ onBack, onNext }: StepProps) {
  const station = useTrekStore((s) => s.draftStation);
  const routes = useTrekStore((s) => s.draftRoutes);
  const selectedId = useTrekStore((s) => s.draft.routeId);
  const selectRoute = useTrekStore((s) => s.selectRoute);

  return (
    <StartTrekStepLayout
      step={2}
      onBack={onBack}
      title="Choose a route"
      subtitle={`Routes linked to ${station?.name ?? 'this base station'}.`}
      footer={
        <GlassButton label="Continue with route" onPress={onNext} disabled={!selectedId} />
      }
    >
      {routes.length === 0 ? (
        <DemoNoticeBanner
          tone="error"
          title="No routes loaded"
          subtitle="Go back and scan the base master QR again."
        />
      ) : (
        <SafeWidget name="RouteList">
          <View style={styles.list} accessibilityRole="radiogroup">
            {routes.map((route) => (
              <SafeWidget key={route.id} name={`RouteCard:${route.id}`}>
                <RouteCard
                  route={route}
                  selected={route.id === selectedId}
                  onPress={() => selectRoute(route.id)}
                />
              </SafeWidget>
            ))}
          </View>
        </SafeWidget>
      )}
    </StartTrekStepLayout>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 14,
  },
});
