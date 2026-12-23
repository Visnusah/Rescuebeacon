import { useRouter } from 'expo-router';
import { ChevronDown, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusPill } from '@/components/feedback/StatusPill';
import { Screen } from '@/components/layout/Screen';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { EscalationColors, EscalationInkLight, Radii, TouchTargets } from '@/core/theme/tokens';
import type { EscalationLadderStep, EscalationLevel } from '@/domain/entities';
import { formatClock, formatOverdueHM } from '@/domain/formatters/trekTime.formatters';
import { ESCALATION_LADDER, type TrekStatusSnapshot } from '@/domain/status/trekStatus';
import { useTrekStatus } from '../hooks/useTrekStatus';

/** When each rung starts for the leg being walked, e.g. "CP B: from 16:50". */
function rungContext(level: EscalationLevel, status: TrekStatusSnapshot): string | null {
  const { window, progress } = status;
  if (!window || !progress.next) return null;
  const to = progress.next.label;
  switch (level) {
    case 'green':
      return `${to}: expected ${formatClock(window.expectedMs)}, on time until ${formatClock(window.latestMs)}`;
    case 'yellow':
      return `${to}: from ${formatClock(window.latestMs)}${
        status.overdueMinutes > 0 ? `, late by ${formatOverdueHM(status.overdueMinutes)}` : ''
      }`;
    case 'orange':
      return `${to}: from ${formatClock(window.checkAtMs)} with no scan or message`;
    default:
      return null;
  }
}

/** Phase 3 — Status Detail: the escalation ladder, current rung expanded. */
export function StatusDetailScreen() {
  const router = useRouter();
  const { palette, highContrast } = useAppTheme();
  const live = useTrekStatus();
  const currentLevel: EscalationLevel | null = live?.status.level ?? null;
  const [expanded, setExpanded] = useState<EscalationLevel | null>(currentLevel ?? 'green');
  const closeSize = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;

  return (
    <Screen>
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={({ pressed }) => [
              styles.close,
              {
                width: closeSize,
                height: closeSize,
                borderRadius: closeSize / 2,
                borderColor: palette.borderSubtle,
                backgroundColor: pressed ? palette.surfaceElevated : palette.surface,
              },
            ]}
          >
            <X size={24} color={palette.textPrimary} />
          </Pressable>
          <Text
            style={[styles.title, { color: palette.textPrimary }]}
            accessibilityRole="header"
          >
            Escalation ladder
          </Text>
          <View style={{ width: closeSize }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <GlassCard radius={Radii.xl} padding={20}>
            <Text style={[styles.intro, { color: palette.textSecondary }]}>
              A delayed log can look like a late group. That is why Yellow comes before Orange.
            </Text>
          </GlassCard>

          {ESCALATION_LADDER.map((step) => (
            <SafeWidget key={step.level} name={`LadderStep-${step.level}`}>
              <LadderCard
                step={step}
                isCurrent={step.level === currentLevel}
                isOpen={expanded === step.level}
                context={live ? rungContext(step.level, live.status) : null}
                onToggle={() => setExpanded((v) => (v === step.level ? null : step.level))}
              />
            </SafeWidget>
          ))}

          <Text style={[styles.footnote, { color: palette.textMuted }]}>
            Times are worked out from about 4,000 recorded hikes, mostly in the Alps, and adjusted for
            climb, altitude, group size and your own pace so far. Red only ever starts with an SOS.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function LadderCard({
  step,
  isCurrent,
  isOpen,
  context,
  onToggle,
}: {
  step: EscalationLadderStep;
  isCurrent: boolean;
  isOpen: boolean;
  context: string | null;
  onToggle: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <GlassCard
      radius={Radii.xl}
      padding={0}
      style={
        isCurrent
          ? {
              borderColor:
                palette.mode === 'light'
                  ? EscalationInkLight[step.level]
                  : EscalationColors[step.level].border,
            }
          : undefined
      }
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        accessibilityLabel={`${step.label}${isCurrent ? ', current status' : ''}`}
        style={styles.cardHeader}
      >
        {/* The pill pins itself to the top of a row, so a wrapper keeps it centred. */}
        <View>
          <StatusPill level={step.level} label={step.label} />
        </View>
        {isCurrent ? (
          <Text style={[styles.current, { color: palette.accent }]}>Current</Text>
        ) : (
          <ChevronDown
            size={22}
            color={palette.textSecondary}
            style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}
          />
        )}
      </Pressable>
      {isOpen ? (
        <View style={styles.cardBody}>
          <Text style={[styles.meaning, { color: palette.textPrimary }]}>{step.meaning}</Text>
          <Text style={[styles.todo, { color: palette.textSecondary }]}>
            What to do: {step.whatToDo}
          </Text>
          {context ? (
            <Text style={[styles.context, { color: palette.textMuted }]}>{context}</Text>
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  close: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 22, fontWeight: '700' },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40, gap: 14 },
  intro: { fontSize: 16, lineHeight: 22 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    minHeight: 72,
  },
  current: { fontSize: 15, fontWeight: '600' },
  cardBody: { paddingHorizontal: 20, paddingBottom: 20, gap: 8 },
  meaning: { fontSize: 16, lineHeight: 22 },
  todo: { fontSize: 15, lineHeight: 21 },
  context: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  footnote: { fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 4 },
});
