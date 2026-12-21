import { ChevronDown, ChevronRight, CircleStop, Flag, QrCode, ScanQrCode } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusPill } from '@/components/feedback/StatusPill';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import type { ActiveTrek, PastTrekSummary } from '@/domain/entities';
import {
  checkpointLetter,
  formatElevation,
  formatIsoTime12h,
  formatShortDate,
} from '@/domain/formatters/trekTime.formatters';
import { getPlannableCheckpoints } from '@/domain/validators/trek.validators';

// ───────────────────────── Ready to trek (empty state) ─────────────────────────

export function ReadyToTrekCard({ onStart }: { onStart: () => void }) {
  const { palette } = useAppTheme();
  return (
    <GlassCard padding={24}>
      <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Ready to trek?</Text>
      <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
        Scan the master QR at the base station to register your route, checkpoints, and group.
      </Text>
      <View style={styles.cardAction}>
        <GlassButton
          label="Scan base QR to start"
          onPress={onStart}
          leftIcon={<QrCode size={20} color={palette.accentText} />}
          accessibilityHint="Opens the Start a Trek flow"
        />
      </View>
    </GlassCard>
  );
}

// ───────────────────────── Past treks ─────────────────────────

function pastTrekMeta(trek: PastTrekSummary): string {
  const days = `${trek.durationDays} ${trek.durationDays === 1 ? 'day' : 'days'}`;
  const who = trek.hikerCount <= 1 ? 'Solo' : `${trek.hikerCount} hikers`;
  const status = trek.status === 'returned_early' ? 'Returned early' : 'Closed';
  return `${formatShortDate(trek.startedAt)} · ${days} · ${who} · ${status}`;
}

function PastTrekRow({ trek }: { trek: PastTrekSummary }) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <Pressable
      onPress={() => {
        void safeHaptics.tap();
        setExpanded((v) => !v);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${trek.routeName}, ${pastTrekMeta(trek)}`}
      accessibilityState={{ expanded }}
    >
      <GlassCard radius={Radii.xl} padding={20}>
        <View style={styles.pastRow}>
          <View style={styles.flex}>
            <Text style={[styles.pastTitle, { color: palette.textPrimary }]}>{trek.routeName}</Text>
            <Text style={[styles.pastMeta, { color: palette.textSecondary }]}>
              {pastTrekMeta(trek)}
            </Text>
          </View>
          <Chevron size={22} color={palette.textSecondary} />
        </View>
        {expanded ? (
          <View style={[styles.pastDetails, { borderTopColor: palette.borderSubtle }]}>
            <Text style={[styles.pastMeta, { color: palette.textSecondary }]}>
              Started {formatShortDate(trek.startedAt)} · {formatIsoTime12h(trek.startedAt)}
            </Text>
            <Text style={[styles.pastMeta, { color: palette.textSecondary }]}>
              Ended {formatShortDate(trek.endedAt)} · {formatIsoTime12h(trek.endedAt)}
            </Text>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              Full check-in history arrives with the Activity log (Phase 5).
            </Text>
          </View>
        ) : null}
      </GlassCard>
    </Pressable>
  );
}

export function PastTrekList({ treks }: { treks: readonly PastTrekSummary[] }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Past treks</Text>
        <Text style={[styles.sectionAside, { color: palette.textSecondary }]}>Synced</Text>
      </View>
      {treks.length === 0 ? (
        <GlassCard padding={20}>
          <Text style={[styles.pastMeta, { color: palette.textSecondary }]}>
            Completed treks will appear here.
          </Text>
        </GlassCard>
      ) : (
        treks.map((trek) => (
          <SafeWidget key={trek.id} name={`PastTrek:${trek.id}`}>
            <PastTrekRow trek={trek} />
          </SafeWidget>
        ))
      )}
    </View>
  );
}

// ───────────────────────── Active trek preview ─────────────────────────

function groupLabel(trek: ActiveTrek): string {
  const total = trek.group.groupSize;
  const unverified = trek.group.members.filter((m) => !m.verifiedAtLastScan).length;
  if (total <= 1) return 'Solo';
  return `${total} hikers${unverified > 0 ? ` (${unverified} unverified)` : ''}`;
}

interface ActiveTrekPreviewCardProps {
  trek: ActiveTrek;
  onScan: () => void;
  onEnd: () => void;
  ending: boolean;
}

/**
 * Phase 2 hand-off card shown once "Hold to start trek" succeeds.
 * Phase 3 replaces this with the full Active Trip status screen (green/yellow/orange/red).
 */
export function ActiveTrekPreviewCard({ trek, onScan, onEnd, ending }: ActiveTrekPreviewCardProps) {
  const { palette } = useAppTheme();
  const plannable = getPlannableCheckpoints(trek.route);
  const etaById = new Map(trek.itinerary.plannedCheckpoints.map((p) => [p.checkpointId, p]));
  const next = plannable[0];
  const nextEta = next ? etaById.get(next.id) : undefined;

  return (
    <GlassCard padding={22}>
      <View style={styles.activeHeader}>
        <View style={styles.flex}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{trek.route.name}</Text>
          <Text style={[styles.pastMeta, { color: palette.textSecondary }]}>
            {trek.route.region}
          </Text>
        </View>
        <StatusPill level="green" />
      </View>

      {next && nextEta ? (
        <View
          style={[
            styles.nextBox,
            { backgroundColor: palette.surfaceInput, borderColor: palette.borderSubtle },
          ]}
        >
          <Flag size={18} color={palette.accent} />
          <View style={styles.flex}>
            <Text style={[styles.nextLabel, { color: palette.textSecondary }]}>
              Next checkpoint
            </Text>
            <Text style={[styles.nextValue, { color: palette.textPrimary }]}>
              CP A · {next.name}
            </Text>
          </View>
          <Text style={[styles.mono, { color: palette.accent }]}>
            {formatIsoTime12h(nextEta.etaISO)}
          </Text>
        </View>
      ) : null}

      <View style={styles.metaList}>
        <MetaLine label="Itinerary" value={`Plan v${trek.itinerary.version}`} mono />
        <MetaLine label="Group" value={groupLabel(trek)} />
        <MetaLine label="Group code" value={trek.groupCode} mono />
        <MetaLine label="Emergency contact" value={trek.emergencyContactName} />
      </View>

      <View style={styles.timeline}>
        {plannable.map((cp, index) => {
          const eta = etaById.get(cp.id);
          return (
            <View key={cp.id} style={styles.timelineRow}>
              <View
                style={[
                  styles.timelineDot,
                  { backgroundColor: index === 0 ? palette.accent : palette.borderStrong },
                ]}
              />
              <Text
                style={[styles.timelineText, { color: palette.textSecondary }]}
                numberOfLines={1}
              >
                CP {checkpointLetter(index)} · {cp.name} ({formatElevation(cp.elevationM)})
              </Text>
              <Text style={[styles.timelineEta, { color: palette.textPrimary }]}>
                {eta ? formatIsoTime12h(eta.etaISO) : '—'}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={[styles.hint, { color: palette.textMuted }]}>
        Live status, check-ins and escalation arrive in Phases 3–4. Your plan is saved on this
        device and works offline.
      </Text>

      <View style={styles.activeActions}>
        <GlassButton
          label="Scan next checkpoint"
          onPress={onScan}
          leftIcon={<ScanQrCode size={19} color={palette.accentText} />}
        />
        <GlassButton
          label="End demo trek"
          variant="secondary"
          onPress={onEnd}
          loading={ending}
          leftIcon={<CircleStop size={17} color={palette.textPrimary} />}
          accessibilityHint="Closes this demo trek and moves it to Past treks"
        />
      </View>
    </GlassCard>
  );
}

function MetaLine({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.metaLine}>
      <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text
        style={[
          mono ? styles.mono : styles.metaValue,
          { color: mono ? palette.accent : palette.textPrimary },
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  cardBody: {
    fontSize: 17,
    lineHeight: 24,
    marginTop: 8,
  },
  cardAction: {
    marginTop: 20,
  },
  section: {
    gap: 12,
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  sectionAside: {
    fontSize: 14,
    fontWeight: '500',
  },
  pastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pastTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  pastMeta: {
    fontSize: 14.5,
    marginTop: 4,
  },
  pastDetails: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 12,
  },
  activeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  nextBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 14,
    marginTop: 16,
  },
  nextLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  nextValue: {
    fontSize: 15.5,
    fontWeight: '600',
    marginTop: 2,
  },
  mono: {
    fontFamily: Fonts.mono,
    fontSize: 15,
    fontWeight: '600',
  },
  metaList: {
    marginTop: 14,
    gap: 10,
  },
  metaLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  metaLabel: {
    fontSize: 14,
  },
  metaValue: {
    fontSize: 14.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  timeline: {
    marginTop: 16,
    gap: 10,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineText: {
    flex: 1,
    fontSize: 13.5,
  },
  timelineEta: {
    fontFamily: Fonts.mono,
    fontSize: 13,
  },
  activeActions: {
    marginTop: 18,
    gap: 10,
  },
});
