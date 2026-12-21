import { useRouter } from 'expo-router';
import { CircleCheck, CloudOff, QrCode, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import { formatIsoTime12h, formatShortDate } from '@/domain/formatters/trekTime.formatters';
import { getPlannableCheckpoints } from '@/domain/validators/trek.validators';
import { useTrekStore } from '@/state/useTrekStore';

/**
 * Clean preview screens for tabs owned by Phases 4–5.
 * They read real Phase 2 trek state so the shell feels alive, and are replaced
 * wholesale by their feature modules in later phases.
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

function NoTrekCard({ message }: { message: string }) {
  const router = useRouter();
  const { palette } = useAppTheme();
  return (
    <GlassCard padding={20}>
      <Text style={[styles.body, { color: palette.textSecondary }]}>{message}</Text>
      <View style={styles.spaced}>
        <GlassButton
          label="Start a trek"
          onPress={() => router.push('/start-trek')}
          leftIcon={<QrCode size={18} color={palette.accentText} />}
        />
      </View>
    </GlassCard>
  );
}

// ───────────────────────── Group (Phase 5) ─────────────────────────

export function GroupTabScreen() {
  const { palette } = useAppTheme();
  const trek = useTrekStore((s) => s.activeTrek);

  return (
    <TabScreenScaffold eyebrow={trek ? trek.route.name : 'No active trek'} title="Group">
      {trek ? (
        <SafeWidget name="GroupMembersCard">
          <GlassCard padding={20}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>Group code</Text>
            <Text style={[styles.code, { color: palette.accent }]}>{trek.groupCode}</Text>
            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />
            {trek.group.members.map((m) => {
              const unverified = !m.verifiedAtLastScan;
              const status = m.role === 'leader' ? 'Leader' : unverified ? 'Unverified' : 'Joined';
              const color =
                m.role === 'leader'
                  ? palette.accent
                  : unverified
                    ? palette.textMuted
                    : palette.textSecondary;
              return (
                <View key={m.id} style={styles.memberRow}>
                  <Text style={[styles.memberName, { color: palette.textPrimary }]}>{m.name}</Text>
                  <Text style={[styles.memberStatus, { color }]}>{status}</Text>
                </View>
              );
            })}
          </GlassCard>
        </SafeWidget>
      ) : (
        <NoTrekCard message="Your group appears here once you start a trek and share the group code." />
      )}
      <SafeWidget name="GroupPhasePreview">
        <PhasePreviewCard
          phase={5}
          title="Live group status"
          body="See who has checked in, verify headcount at each checkpoint, and split the group safely."
          bullets={[
            'Per-member last-seen checkpoint',
            'Headcount verification at scans',
            'Split group with its own plan version',
          ]}
        />
      </SafeWidget>
    </TabScreenScaffold>
  );
}

// ───────────────────────── Scan (Phase 4) ─────────────────────────

export function ScanTabScreen() {
  const { palette } = useAppTheme();
  const trek = useTrekStore((s) => s.activeTrek);
  const next = trek ? getPlannableCheckpoints(trek.route)[0] : undefined;
  const nextEta =
    trek && next
      ? trek.itinerary.plannedCheckpoints.find((p) => p.checkpointId === next.id)
      : undefined;

  return (
    <TabScreenScaffold eyebrow="Checkpoint check-in" title="Scan">
      {trek && next ? (
        <SafeWidget name="ScanNextCheckpoint">
          <GlassCard padding={20}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>Next checkpoint</Text>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              CP A · {next.name}
            </Text>
            {nextEta ? (
              <Text style={[styles.code, { color: palette.accent }]}>
                ETA {formatIsoTime12h(nextEta.etaISO)}
              </Text>
            ) : null}
            <Text style={[styles.body, { color: palette.textMuted }]}>
              QR payload · {next.qrCodePayload}
            </Text>
          </GlassCard>
        </SafeWidget>
      ) : (
        <NoTrekCard message="Start a trek first — checkpoint scans are linked to your itinerary." />
      )}
      <SafeWidget name="ScanPhasePreview">
        <PhasePreviewCard
          phase={4}
          title="Checkpoint scanning"
          body="Scan the QR at each teahouse checkpoint to log your group’s progress, even offline."
          bullets={[
            'Camera scanner with demo fallback (already built for the base QR)',
            'Check-in sheet: continue, return, or split',
            'Itinerary amendments only at verified checkpoints',
          ]}
        />
      </SafeWidget>
    </TabScreenScaffold>
  );
}

// ───────────────────────── Activity (Phase 5) ─────────────────────────

export function ActivityTabScreen() {
  const { palette } = useAppTheme();
  const trek = useTrekStore((s) => s.activeTrek);

  return (
    <TabScreenScaffold eyebrow="Log & outbox" title="Activity">
      {trek ? (
        <SafeWidget name="ActivityStartEvent">
          <GlassCard padding={18}>
            <View style={styles.eventRow}>
              <CircleCheck size={20} color={palette.accent} />
              <View style={styles.flex}>
                <Text style={[styles.memberName, { color: palette.textPrimary }]}>
                  Trek started · Plan v{trek.itinerary.version}
                </Text>
                <Text style={[styles.bulletText, { color: palette.textSecondary }]}>
                  {formatShortDate(trek.startedAt)} · {formatIsoTime12h(trek.startedAt)} ·{' '}
                  {trek.route.name}
                </Text>
              </View>
            </View>
            <View style={[styles.eventRow, styles.spaced]}>
              <CloudOff size={18} color={palette.textMuted} />
              <Text style={[styles.bulletText, { color: palette.textMuted }]}>
                Saved on this device · syncs once the backend is connected
              </Text>
            </View>
          </GlassCard>
        </SafeWidget>
      ) : (
        <NoTrekCard message="No activity yet. Check-ins and alerts will be logged here." />
      )}
      <SafeWidget name="ActivityPhasePreview">
        <PhasePreviewCard
          phase={5}
          title="Activity log & outbox"
          body="Every scan and alert is queued offline first, then delivered — with visible delivery state."
          bullets={['Queued → sent → delivered states', 'Retry failed deliveries', 'SOS hold & confirm']}
        />
      </SafeWidget>
    </TabScreenScaffold>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  spaced: {
    marginTop: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 20,
    fontWeight: '600',
    marginTop: 6,
    letterSpacing: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '500',
  },
  memberStatus: {
    fontSize: 14.5,
    fontWeight: '500',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
