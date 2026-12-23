import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';
import { arrivalRanges } from '@/domain/builders/trekPlan.builder';
import { DECLARED_FITNESS_OPTIONS } from '@/domain/entities';
import {
  getPlannableCheckpoints,
  validatePlannedStops,
} from '@/domain/validators/trek.validators';
import { selectDraftRoute, useTrekStore } from '@/state/useTrekStore';
import { PlanStopRow } from '../components/PlanStopRow';
import { StartTrekStepLayout } from '../components/StartTrekStepLayout';

interface StepProps {
  onBack: () => void;
  onNext: () => void;
}

/** Start a Trek 3 — Build plan: per-checkpoint ETAs, overnight stops, pace & buffer notes. */
export function BuildPlanStep({ onBack, onNext }: StepProps) {
  const { palette } = useAppTheme();
  const route = useTrekStore(selectDraftRoute);
  const draft = useTrekStore((s) => s.draft);
  const shiftStopEta = useTrekStore((s) => s.shiftStopEta);
  const toggleOvernight = useTrekStore((s) => s.toggleOvernight);
  const setFitness = useTrekStore((s) => s.setFitness);
  const resuggestPlan = useTrekStore((s) => s.resuggestPlan);
  const setBufferNotes = useTrekStore((s) => s.setBufferNotes);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const plannable = useMemo(() => (route ? getPlannableCheckpoints(route) : []), [route]);
  const issues = useMemo(
    () => (route ? validatePlannedStops(draft.plannedStops, route) : []),
    [route, draft.plannedStops]
  );
  const ranges = useMemo(
    () =>
      route
        ? arrivalRanges(route, draft.plannedStops, draft.declaredFitness, Math.max(1, draft.members.length))
        : {},
    [route, draft.plannedStops, draft.declaredFitness, draft.members.length]
  );
  const issueByCheckpoint = new Map(
    issues.filter((i) => i.checkpointId).map((i) => [i.checkpointId as string, i.message])
  );
  const generalIssue = issues.find((i) => !i.checkpointId)?.message ?? null;

  if (!route) {
    return (
      <StartTrekStepLayout
        step={3}
        onBack={onBack}
        title="Build your plan"
        subtitle="Choose a route first."
        footer={<GlassButton label="Back to routes" variant="secondary" onPress={onBack} />}
      >
        <DemoNoticeBanner tone="error" title="No route selected" />
      </StartTrekStepLayout>
    );
  }

  return (
    <StartTrekStepLayout
      step={3}
      onBack={onBack}
      title="Build your plan"
      subtitle="ETAs follow the slowest member."
      footer={
        <GlassButton
          label="Save checkpoint ETAs"
          onPress={() => {
            setEditingId(null);
            onNext();
          }}
          disabled={issues.length > 0}
          accessibilityHint={
            issues.length > 0 ? 'Fix the highlighted ETAs first' : 'Continues to Add your group'
          }
        />
      }
    >
      <SafeWidget name="PlanStopsCard">
        <GlassCard padding={0} radius={Radii.xl}>
          <View style={styles.rows}>
            {plannable.map((cp, index) => {
              const stop = draft.plannedStops.find((s) => s.checkpointId === cp.id);
              if (!stop) return null;
              return (
                <PlanStopRow
                  key={cp.id}
                  index={index}
                  checkpoint={cp}
                  stop={stop}
                  range={ranges[cp.id] ?? null}
                  isFinal={index === plannable.length - 1}
                  isEditing={editingId === cp.id}
                  error={issueByCheckpoint.get(cp.id) ?? null}
                  showDivider={index < plannable.length - 1}
                  onToggleEdit={() => setEditingId((cur) => (cur === cp.id ? null : cp.id))}
                  onShift={(delta) => shiftStopEta(cp.id, delta)}
                  onToggleOvernight={() => toggleOvernight(cp.id)}
                />
              );
            })}
          </View>
        </GlassCard>
      </SafeWidget>

      {generalIssue ? <DemoNoticeBanner tone="error" title={generalIssue} /> : null}

      <SafeWidget name="PlanDetailsCard">
        <GlassCard padding={0} radius={Radii.xl}>
          <Pressable
            onPress={() => {
              void safeHaptics.tap();
              setDetailsOpen((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: detailsOpen }}
            style={styles.detailsHeader}
          >
            <Text style={[styles.detailsTitle, { color: palette.textPrimary }]}>
              Details & buffer notes
            </Text>
            {detailsOpen ? (
              <ChevronDown size={20} color={palette.textSecondary} />
            ) : (
              <ChevronRight size={20} color={palette.textSecondary} />
            )}
          </Pressable>

          {detailsOpen ? (
            <View style={styles.detailsBody}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                Slowest member’s pace
              </Text>
              <View style={styles.chips} accessibilityRole="radiogroup">
                {DECLARED_FITNESS_OPTIONS.map((opt) => (
                  <SelectableChip
                    key={opt.id}
                    label={opt.label}
                    selected={draft.declaredFitness === opt.id}
                    onPress={() => setFitness(opt.id)}
                  />
                ))}
              </View>
              <Text style={[styles.hint, { color: palette.textMuted }]}>
                ETAs come from recorded hikes, adjusted for climb, altitude and pace. Changing the
                pace suggests every ETA again and keeps your overnight stops.
              </Text>
              <GlassTextInput
                label="Buffer notes (shared with the ward office)"
                placeholder="e.g. Extra acclimatisation day at Langtang Village if weather turns"
                value={draft.bufferNotes}
                onChangeText={setBufferNotes}
                multiline
                maxLength={400}
              />
              <GlassButton
                label="Re-suggest ETAs"
                variant="ghost"
                onPress={resuggestPlan}
                leftIcon={<RefreshCw size={16} color={palette.accent} />}
              />
            </View>
          ) : null}
        </GlassCard>
      </SafeWidget>
    </StartTrekStepLayout>
  );
}

const styles = StyleSheet.create({
  rows: {
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  detailsHeader: {
    minHeight: 64,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailsTitle: {
    fontSize: 16.5,
    fontWeight: '500',
  },
  detailsBody: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 17,
  },
});
