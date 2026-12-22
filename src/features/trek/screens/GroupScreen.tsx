import { useRouter } from 'expo-router';
import { ArrowLeftRight, UserPlus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { EmptyStateCard } from '@/components/feedback/SystemStateCards';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SheetSlot } from '@/components/layout/SheetHost';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import type { ActiveTrek, GroupMember } from '@/domain/entities';
import { formatIsoTime24h } from '@/domain/formatters/trekTime.formatters';
import {
  describeMember,
  getScannerMemberId,
  getSelfMemberId,
  lastSeenTogether,
  memberBadge,
  memberInitials,
  type MemberBadge,
} from '@/domain/status/trekGroup';
import { getTrekProgress } from '@/domain/status/trekStatus';
import { useTrekStore } from '@/state/useTrekStore';
import { AddMemberSheet, PassScannerSheet } from '../components/GroupSheets';
import { useTrekStatus } from '../hooks/useTrekStatus';

type OpenSheet = 'add' | 'scanner' | null;

/** Phase 5 — Group tab: who's here, who scans, who split off. */
export function GroupScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const live = useTrekStatus();
  const isBusy = useTrekStore((s) => s.isBusy);
  const addTrekMember = useTrekStore((s) => s.addTrekMember);
  const passScannerRole = useTrekStore((s) => s.passScannerRole);
  const [sheet, setSheet] = useState<OpenSheet>(null);

  if (!live) {
    return (
      <TabScreenScaffold eyebrow="Your hiking group" title="Group">
        <EmptyStateCard
          title="No group yet"
          body="Your group appears here once you start a trek at the base station."
          actionLabel="Start a trek"
          onAction={() => router.push('/start-trek')}
        />
      </TabScreenScaffold>
    );
  }

  const { trek, signals } = live;
  const scannerId = getScannerMemberId(trek);
  const selfId = getSelfMemberId(trek);
  const canPass = trek.group.members.some((m) => m.hasApp && m.id !== scannerId);

  return (
    <>
      <TabScreenScaffold
        eyebrow={`Code ${trek.groupCode}`}
        title="Group"
        rightAccessory={<AddMemberButton onPress={() => setSheet('add')} />}
      >
        <SafeWidget name="GroupOrbitCard">
          <GroupOrbitCard trek={trek} />
        </SafeWidget>

        <SafeWidget name="GroupMemberList">
          <GlassCard padding={6}>
            {trek.group.members.map((m, i) => (
              <MemberRow
                key={m.id}
                member={m}
                first={i === 0}
                isSelf={m.id === selfId}
                subtitle={describeMember(m, {
                  isSelf: m.id === selfId,
                  isScanner: m.id === scannerId,
                  batteryPct: signals.batteryPct,
                })}
              />
            ))}
          </GlassCard>
        </SafeWidget>

        {trek.splits.length > 0 ? (
          <SafeWidget name="GroupSplits">
            <SplitsCard trek={trek} />
          </SafeWidget>
        ) : null}

        <GlassButton
          label="Pass scanner role"
          variant="secondary"
          onPress={() => setSheet('scanner')}
          disabled={!canPass}
          leftIcon={<ArrowLeftRight size={20} color={palette.accent} />}
          accessibilityHint="Choose another member with the app to scan checkpoints"
        />
        {!canPass ? (
          <Text style={[styles.hint, { color: palette.textMuted }]}>
            Only members with the app can scan. Nobody else in the group has it.
          </Text>
        ) : null}
      </TabScreenScaffold>

      <SheetSlot>
        {sheet === 'add' ? (
          <SafeWidget name="AddMemberSheet">
            <AddMemberSheet busy={isBusy} onClose={() => setSheet(null)} onAdd={addTrekMember} />
          </SafeWidget>
        ) : null}
      </SheetSlot>
      <SheetSlot>
        {sheet === 'scanner' ? (
          <SafeWidget name="PassScannerSheet">
            <PassScannerSheet
              members={trek.group.members}
              scannerMemberId={scannerId}
              busy={isBusy}
              onClose={() => setSheet(null)}
              onPass={(id) => {
                void passScannerRole(id).then((ok) => {
                  if (ok) {
                    void safeHaptics.success();
                    setSheet(null);
                  }
                });
              }}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
    </>
  );
}

function AddMemberButton({ onPress }: { onPress: () => void }) {
  const { palette, highContrast } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add member"
      style={({ pressed }) => [
        styles.addButton,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          borderColor: palette.borderStrong,
          backgroundColor: pressed ? palette.surfaceElevated : palette.surface,
        },
      ]}
    >
      <UserPlus size={20} color={palette.accent} />
      <Text style={[styles.addText, { color: palette.accent }]}>Add member</Text>
    </Pressable>
  );
}

const ORBIT = 260;
const ORBIT_R = 96;

function GroupOrbitCard({ trek }: { trek: ActiveTrek }) {
  const { palette } = useAppTheme();
  const members = trek.group.members;
  const n = Math.max(1, members.length);
  const avatar = Math.max(40, Math.min(62, (2 * Math.PI * ORBIT_R) / n - 10));
  const seen = lastSeenTogether(trek);
  const leaderId = members.find((m) => m.role === 'leader')?.id;

  return (
    <GlassCard padding={20}>
      <View
        style={styles.orbit}
        accessible
        accessibilityLabel={`${members.length} hikers in the group`}
      >
        <Svg width={ORBIT} height={ORBIT} style={StyleSheet.absoluteFill}>
          <Circle
            cx={ORBIT / 2}
            cy={ORBIT / 2}
            r={ORBIT_R}
            stroke={palette.borderStrong}
            strokeWidth={2}
            strokeDasharray="6 8"
            fill="none"
          />
        </Svg>
        {members.map((m, i) => {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          const x = ORBIT / 2 + ORBIT_R * Math.cos(angle) - avatar / 2;
          const y = ORBIT / 2 + ORBIT_R * Math.sin(angle) - avatar / 2;
          const isLeader = m.id === leaderId;
          return (
            <View
              key={m.id}
              style={[
                styles.avatar,
                {
                  left: x,
                  top: y,
                  width: avatar,
                  height: avatar,
                  borderRadius: avatar / 2,
                  backgroundColor: isLeader ? palette.accent : palette.surfaceElevated,
                  borderColor: m.hasApp ? 'transparent' : palette.borderStrong,
                },
              ]}
            >
              <Text
                style={[
                  styles.avatarText,
                  { color: isLeader ? palette.accentText : m.hasApp ? palette.textPrimary : palette.textSecondary },
                ]}
              >
                {memberInitials(m.name)}
              </Text>
            </View>
          );
        })}
        <Text style={[styles.count, { color: palette.textPrimary }]}>{members.length}</Text>
        <Text style={[styles.countLabel, { color: palette.textSecondary }]}>
          {members.length === 1 ? 'Hiker' : 'Hikers'}
        </Text>
      </View>
      <Text style={[styles.lastSeen, { color: palette.textSecondary }]}>
        Last seen together: {seen.label} · {formatIsoTime24h(seen.timestamp)}
      </Text>
    </GlassCard>
  );
}

const BADGE_LABEL: Record<MemberBadge, string> = {
  leader: 'Leader',
  member: 'Member',
  unverified: 'Unverified',
};

function MemberRow({
  member,
  first,
  isSelf,
  subtitle,
}: {
  member: GroupMember;
  first: boolean;
  isSelf: boolean;
  subtitle: string;
}) {
  const { palette } = useAppTheme();
  const badge = memberBadge(member);
  return (
    <View
      style={[
        styles.memberRow,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.borderSubtle },
      ]}
      accessible
      accessibilityLabel={`${member.name}${isSelf ? ', you' : ''}. ${subtitle}. ${BADGE_LABEL[badge]}.`}
    >
      <View style={styles.flex}>
        <Text style={[styles.memberName, { color: palette.textPrimary }]}>
          {member.name}
          {isSelf ? ' (You)' : ''}
        </Text>
        <Text style={[styles.memberMeta, { color: palette.textSecondary }]}>{subtitle}</Text>
      </View>
      <View
        style={[
          styles.badge,
          { backgroundColor: badge === 'leader' ? palette.accent : palette.surfaceElevated },
        ]}
      >
        <Text
          style={[
            styles.badgeText,
            { color: badge === 'leader' ? palette.accentText : palette.textSecondary },
          ]}
        >
          {BADGE_LABEL[badge]}
        </Text>
      </View>
    </View>
  );
}

function SplitsCard({ trek }: { trek: ActiveTrek }) {
  const { palette } = useAppTheme();
  const labelById = new Map(getTrekProgress(trek).stops.map((s) => [s.checkpoint.id, s.label]));
  return (
    <GlassCard padding={18}>
      <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>Split off</Text>
      {trek.splits.map((s) => (
        <View key={s.id} style={styles.splitRow}>
          <Text style={[styles.memberName, { color: palette.textPrimary }]}>
            {s.memberNames.join(', ')}
          </Text>
          <Text style={[styles.memberMeta, { color: palette.textSecondary }]}>
            Turned back at {labelById.get(s.atCheckpointId) ?? 'a checkpoint'} ·{' '}
            {formatIsoTime24h(s.createdAt)} ·{' '}
            {s.hasScannerPhone
              ? 'can scan on their own phone'
              : 'no scanner phone, not visible until they reach base'}
          </Text>
        </View>
      ))}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hint: { fontSize: 13.5, textAlign: 'center', marginTop: -6 },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 18,
  },
  addText: { fontSize: 16, fontWeight: '600' },
  orbit: {
    width: ORBIT,
    height: ORBIT,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarText: { fontSize: 18, fontWeight: '600' },
  count: { fontSize: 54, fontWeight: '700', lineHeight: 60 },
  countLabel: { fontSize: 17 },
  lastSeen: { fontSize: 16, textAlign: 'center', marginTop: 8 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  memberName: { fontSize: 18, fontWeight: '500' },
  memberMeta: { fontSize: 15, marginTop: 3, lineHeight: 20 },
  badge: { borderRadius: Radii.pill, paddingHorizontal: 14, paddingVertical: 7 },
  badgeText: { fontSize: 15, fontWeight: '600' },
  cardEyebrow: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  splitRow: { paddingVertical: 8 },
});
