import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ElevationSparkline } from '@/components/illustrations/TrekIllustrations';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';
import { buildElevationProfile } from '@/domain/builders/trekPlan.builder';
import type { Route } from '@/domain/entities';
import { formatElevation } from '@/domain/formatters/trekTime.formatters';

interface RouteCardProps {
  route: Route;
  selected: boolean;
  onPress: () => void;
}

export function routeMetaLine(route: Route): string {
  const km = `${route.totalDistanceKm.toFixed(1)} km`;
  return `${km} · Max ${formatElevation(route.maxElevationM)} · ${route.checkpoints.length} checkpoints`;
}

/** Phase 2 — Choose Route card with selection ring + elevation sparkline. */
export function RouteCard({ route, selected, onPress }: RouteCardProps) {
  const { palette } = useAppTheme();

  return (
    <Pressable
      onPress={() => {
        void safeHaptics.tap();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${route.name}, ${routeMetaLine(route)}`}
    >
      {({ pressed }) => (
        <GlassCard
          padding={20}
          radius={Radii.xl}
          style={[
            selected && { borderColor: palette.accent, borderWidth: 2 },
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
              {route.name}
            </Text>
            {selected ? (
              <Text style={[styles.selected, { color: palette.accent }]}>Selected</Text>
            ) : (
              <ChevronRight size={20} color={palette.textSecondary} />
            )}
          </View>
          <Text style={[styles.meta, { color: palette.textSecondary }]}>{routeMetaLine(route)}</Text>
          <Text style={[styles.region, { color: palette.textMuted }]}>{route.region}</Text>
          <View style={styles.sparkline}>
            <SafeWidget name={`Sparkline:${route.id}`} silent>
              <ElevationSparkline
                profile={buildElevationProfile(route)}
                color={selected ? palette.accent : palette.textSecondary}
              />
            </SafeWidget>
          </View>
        </GlassCard>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
  },
  selected: {
    fontSize: 14,
    fontWeight: '600',
  },
  meta: {
    fontSize: 15,
    marginTop: 8,
  },
  region: {
    fontSize: 12.5,
    marginTop: 2,
  },
  sparkline: {
    marginTop: 12,
  },
});
