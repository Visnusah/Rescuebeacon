import { ChevronDown, ChevronRight, QrCode } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii } from '@/core/theme/tokens';
import { EmptyStateCard } from '@/components/feedback/SystemStateCards';
import type { PastTrekSummary } from '@/domain/entities';
import { describeCompletion } from '@/domain/status/trekCompletion';
import { formatIsoTime12h, formatShortDate } from '@/domain/formatters/trekTime.formatters';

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
            {describeCompletion(trek).map((row) => (
              <Text key={row.label} style={[styles.pastMeta, { color: palette.textSecondary }]}>
                {row.label}: {row.value}
              </Text>
            ))}
          </View>
        ) : null}
      </GlassCard>
    </Pressable>
  );
}

export function PastTrekList({
  treks,
  onStartTrek,
}: {
  treks: readonly PastTrekSummary[];
  onStartTrek: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Past treks</Text>
        <Text style={[styles.sectionAside, { color: palette.textSecondary }]}>On this phone</Text>
      </View>
      {treks.length === 0 ? (
        <EmptyStateCard
          title="No past treks yet"
          body="Completed base-to-base treks and safety logs will appear here."
          actionLabel="Start a trek"
          onAction={onStartTrek}
        />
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
});
