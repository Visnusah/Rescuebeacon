import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { HoldToConfirmButton } from '@/components/inputs/HoldToConfirmButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import { computeDepartureShiftMinutes } from '@/domain/builders/trekPlan.builder';
import {
  formatDurationShort,
  formatEtaOffset24h,
} from '@/domain/formatters/trekTime.formatters';
import { summarizeDraftGroup, validateTrekDraft } from '@/domain/validators/trek.validators';
import { useAuthStore } from '@/state/useAuthStore';
import { selectDraftRoute, useTrekStore } from '@/state/useTrekStore';
import { StartTrekStepLayout } from '../components/StartTrekStepLayout';

interface ReviewStartStepProps {
  onBack: () => void;
  /** Called right before the store call so the flow can hide the soon-empty draft. */
  onStarting: () => void;
  onStarted: () => void;
}

/** "Maya Khadka (Sister)" → "Maya Khadka" */
function contactDisplayName(nameAndRelation: string | undefined): string {
  if (!nameAndRelation?.trim()) return 'Not set';
  return nameAndRelation.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/** Start a Trek 5 — Review and start (creates itinerary Plan v1). */
export function ReviewStartStep({ onBack, onStarting, onStarted }: ReviewStartStepProps) {
  const { palette } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const draft = useTrekStore((s) => s.draft);
  const route = useTrekStore(selectDraftRoute);
  const station = useTrekStore((s) => s.draftStation);
  const isBusy = useTrekStore((s) => s.isBusy);
  const lastError = useTrekStore((s) => s.lastError);
  const startTrek = useTrekStore((s) => s.startTrek);

  const issues = useMemo(() => validateTrekDraft(draft, route), [draft, route]);
  const group = summarizeDraftGroup(draft.members, draft.isSolo);
  const firstStop = draft.plannedStops[0];
  // Same rule the repository applies on start (see computeDepartureShiftMinutes).
  const departureShift = computeDepartureShiftMinutes(new Date());
  const emergencyContact = contactDisplayName(
    user?.safetyProfile?.emergencyContact.nameAndRelation
  );

  const handleStart = async () => {
    onStarting();
    const ok = await startTrek({ emergencyContactName: emergencyContact });
    if (ok) onStarted();
  };

  return (
    <StartTrekStepLayout
      step={5}
      onBack={onBack}
      title="Review and start"
      subtitle="Creates itinerary Plan v1 on start."
      titleAccessory={
        <View style={[styles.planPill, { borderColor: palette.borderStrong }]}>
          <Text style={[styles.planPillText, { color: palette.accent }]}>Plan v1</Text>
        </View>
      }
      footer={
        <HoldToConfirmButton
          label="Hold to start trek"
          holdingLabel="Keep holding to start…"
          onConfirm={() => void handleStart()}
          disabled={issues.length > 0}
          loading={isBusy}
          accessibilityHint="Press and hold to register this trek and start Plan v1"
        />
      }
    >
      <SafeWidget name="TrekReviewSummary">
        <GlassCard padding={24} radius={Radii.xl}>
          <SummaryRow label="Route" value={route?.name ?? '—'} />
          <SummaryRow label="Base station" value={station?.name ?? '—'} />
          <SummaryRow label="Group size" value={group.label} />
          <SummaryRow
            label="First ETA"
            value={
              firstStop
                ? `CP A · ${formatEtaOffset24h(firstStop.etaOffsetMinutes + departureShift)}`
                : '—'
            }
            mono
          />
          <SummaryRow label="Emergency contact" value={emergencyContact} />
        </GlassCard>
      </SafeWidget>

      {departureShift > 0 ? (
        <DemoNoticeBanner
          title="Starting after 08:00"
          subtitle={`${
            draft.plannedStops.some((s) => s.isOvernightStop)
              ? 'ETAs up to your first night move'
              : 'Every ETA moves'
          } back ${formatDurationShort(departureShift)} to match your real departure.`}
        />
      ) : null}

      {issues.length > 0 ? (
        <DemoNoticeBanner
          tone="error"
          title="Finish your plan first"
          subtitle={issues.map((i) => i.message).join(' ')}
        />
      ) : null}

      {lastError ? (
        <DemoNoticeBanner tone="error" title="Couldn’t start trek" subtitle={lastError.message} />
      ) : null}

      <Text style={[styles.disclaimer, { color: palette.textSecondary }]}>
        Schedule changes are allowed only at your next checkpoint. RescueBeacon does not replace
        emergency services.
      </Text>
    </StartTrekStepLayout>
  );
}

function SummaryRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text
        style={[
          mono ? styles.rowMono : styles.rowValue,
          { color: mono ? palette.accent : palette.textPrimary },
        ]}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  planPill: {
    borderWidth: 1.5,
    borderRadius: Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  planPillText: {
    fontFamily: Fonts.mono,
    fontSize: 16,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 16,
  },
  rowLabel: {
    fontSize: 16.5,
  },
  rowValue: {
    fontSize: 16.5,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  rowMono: {
    fontFamily: Fonts.mono,
    fontSize: 16,
    fontWeight: '600',
  },
  disclaimer: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
