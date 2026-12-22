import { ArrowUpRight, ChevronDown, ChevronRight, QrCode } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import { EmptyStateCard } from '@/components/feedback/SystemStateCards';
import type { PastTrekSummary } from '@/domain/entities';
import { describeCompletion } from '@/domain/status/trekCompletion';
import { formatIsoTime12h, formatShortDate } from '@/domain/formatters/trekTime.formatters';

// ───────────────────────── Ready to trek (empty state) ─────────────────────────

export function ReadyToTrekCard({ onStart }: { onStart: () => void }) {
  const { palette } = useAppTheme();
  return (
    <GlassCard padding={24}>
      <View style={styles.readyTop}>
        <View style={[styles.readyPill, { borderColor: palette.borderStrong }]}>
          <View style={[styles.readyDot, { backgroundColor: palette.textPrimary }]} />
          <Text style={[styles.readyText, { color: palette.textSecondary }]}>Base QR ready</Text>
        </View>
        <ArrowUpRight size={22} color={palette.textSecondary} />
      </View>
      <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Ready to trek?</Text>
      <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
        Scan the base station QR to register your route, checkpoints, and group.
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

// ───────────────────────── Readiness tiles ─────────────────────────

/** Is this phone ready to leave base? Signal, emergency contact, battery. */
export function ReadinessTiles({
  online,
  hasContact,
  batteryPct,
}: {
  online: boolean;
  hasContact: boolean;
  batteryPct: number | null;
}) {
  const { palette } = useAppTheme();
  const tiles = [
    { label: 'Signal', value: online ? 'Online' : 'Offline' },
    { label: 'Contact', value: hasContact ? '1 saved' : 'Not set' },
    { label: 'Battery', value: batteryPct === null ? 'Unknown' : `${batteryPct}%` },
  ];
  return (
    <View style={styles.tiles}>
      {tiles.map((t) => (
        <GlassCard key={t.label} radius={Radii.lg} padding={16} style={styles.flex}>
          <View accessible accessibilityLabel={`${t.label}: ${t.value}`}>
            <Text style={[styles.tileLabel, { color: palette.textSecondary }]}>{t.label}</Text>
            <Text
              style={[styles.tileValue, { color: palette.textPrimary }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t.value}
            </Text>
          </View>
        </GlassCard>
      ))}
    </View>
  );
}

// ───────────────────────── Past treks ─────────────────────────

function pastTrekMeta(trek: PastTrekSummary): string {
  const days = `${trek.durationDays} ${trek.durationDays === 1 ? 'day' : 'days'}`;
  const who = trek.hikerCount <= 1 ? 'Solo' : `${trek.hikerCount} hikers`;
  const status = trek.status === 'returned_early' ? 'Returned early' : 'Closed';
  return `${formatShortDate(trek.startedAt)} · ${days} · ${who} · ${status}`;
}

function PastTrekRow({ trek, first }: { trek: PastTrekSummary; first: boolean }) {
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
      style={({ pressed }) => [
        styles.pastPress,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.borderStrong },
        pressed && { backgroundColor: palette.surfaceInput },
      ]}
    >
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
        <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>Past treks</Text>
        {treks.length > 0 ? (
          <Text style={[styles.sectionAside, { color: palette.textMuted }]}>{treks.length} saved</Text>
        ) : null}
      </View>
      {treks.length === 0 ? (
        <EmptyStateCard
          title="No past treks yet"
          body="Completed base-to-base treks and safety logs will appear here."
          actionLabel="Start a trek"
          onAction={onStartTrek}
        />
      ) : (
        <GlassCard padding={0}>
          {treks.map((trek, i) => (
            <SafeWidget key={trek.id} name={`PastTrek:${trek.id}`}>
              <PastTrekRow trek={trek} first={i === 0} />
            </SafeWidget>
          ))}
        </GlassCard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  readyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  readyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  readyDot: { width: 7, height: 7, borderRadius: 4 },
  readyText: { fontFamily: Fonts.mono, fontSize: 12.5 },
  tiles: { flexDirection: 'row', gap: 10 },
  tileLabel: { fontSize: 13 },
  tileValue: { fontSize: 16, fontWeight: '500', marginTop: 6 },
  pastPress: { padding: 20 },
  cardTitle: {
    fontSize: 26,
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
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  sectionAside: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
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
