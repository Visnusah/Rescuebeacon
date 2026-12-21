import { Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from '@/components/layout/GlassCard';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';

/**
 * "Phase N preview" card for areas not built yet (Profile & Settings → Phase 6).
 * The Group / Scan / Activity placeholder tabs were replaced in Phases 4–5.
 */

interface PhasePreviewCardProps {
  phase: number;
  title: string;
  body: string;
  bullets: readonly string[];
}

export function PhasePreviewCard({ phase, title, body, bullets }: PhasePreviewCardProps) {
  const { palette } = useAppTheme();
  return (
    <GlassCard padding={20}>
      <View
        style={[
          styles.badge,
          { backgroundColor: palette.accentSoft, borderColor: palette.accentBorder },
        ]}
      >
        <Sparkles size={13} color={palette.accent} />
        <Text style={[styles.badgeText, { color: palette.accent }]}>Phase {phase} preview</Text>
      </View>
      <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Text style={[styles.body, { color: palette.textSecondary }]}>{body}</Text>
      <View style={styles.bullets}>
        {bullets.map((b) => (
          <View key={b} style={styles.bulletRow}>
            <View style={[styles.bulletDot, { backgroundColor: palette.borderStrong }]} />
            <Text style={[styles.bulletText, { color: palette.textSecondary }]}>{b}</Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2,
  },
  body: {
    fontSize: 14.5,
    lineHeight: 21,
    marginTop: 6,
  },
  bullets: {
    marginTop: 12,
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
});
