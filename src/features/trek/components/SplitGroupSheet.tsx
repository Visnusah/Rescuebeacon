import { Info, QrCode, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import type { GroupMember } from '@/domain/entities';
import { validateSplit } from '@/domain/status/checkpointScan';

interface SplitGroupSheetProps {
  members: readonly GroupMember[];
  /** Phase 5: whoever holds the scanner role stays in Group 1 (defaults to the leader). */
  scannerMemberId: string | null;
  initialTurningBackIds: readonly string[];
  onClose: () => void;
  onConfirm: (turningBackIds: readonly string[]) => void;
}

/**
 * Phase 4 — Split Group sheet. Group 1 continues with this phone (the scanner);
 * tapping a member moves them to Group 2, which turns back.
 */
export function SplitGroupSheet({
  members,
  scannerMemberId,
  initialTurningBackIds,
  onClose,
  onConfirm,
}: SplitGroupSheetProps) {
  const { palette, highContrast } = useAppTheme();
  const [back, setBack] = useState<readonly string[]>(initialTurningBackIds);
  const scanner =
    members.find((m) => m.id === scannerMemberId) ??
    members.find((m) => m.role === 'leader') ??
    null;
  const groupOne = members.filter((m) => !back.includes(m.id));
  const groupTwo = members.filter((m) => back.includes(m.id));
  const error = validateSplit(members, back, scanner?.id ?? null);
  const groupTwoHasApp = groupTwo.some((m) => m.hasApp);
  const closeSize = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;

  const toggle = (member: GroupMember) => {
    if (member.id === scanner?.id) return;
    setBack((ids) => (ids.includes(member.id) ? ids.filter((i) => i !== member.id) : [...ids, member.id]));
  };

  return (
    <BottomSheetPanel
      accessibilityLabel="Split group"
      onDismiss={onClose}
      footer={
        <>
          <GlassButton
            label="Confirm split"
            onPress={() => onConfirm(back)}
            disabled={!!error}
            accessibilityHint="Group 2 turns back; Group 1 continues with this phone"
          />
          {error ? (
            <Text style={[styles.hint, { color: palette.textSecondary }]}>{error}</Text>
          ) : null}
        </>
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
            Split group
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Tap a member to move between Group 1 and Group 2.
          </Text>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close split group"
          style={({ pressed }) => [
            styles.close,
            {
              width: closeSize,
              height: closeSize,
              borderRadius: closeSize / 2,
              backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
            },
          ]}
        >
          <X size={22} color={palette.textPrimary} />
        </Pressable>
      </View>

      <GroupBox
        title="Group 1 · Continuing"
        meta={scanner ? `Scanner: ${scanner.name.split(' ')[0]}` : 'Scanner phone'}
        metaAccent
      >
        {groupOne.map((m) => (
          <MemberChip
            key={m.id}
            member={m}
            isScanner={m.id === scanner?.id}
            onPress={() => toggle(m)}
          />
        ))}
      </GroupBox>

      <GroupBox
        title="Group 2 · Turning back"
        meta={groupTwo.length === 0 ? 'Empty' : groupTwoHasApp ? 'Has the app' : 'No scanner phone'}
      >
        {groupTwo.length === 0 ? (
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            Tap someone in Group 1 to move them here.
          </Text>
        ) : (
          groupTwo.map((m) => (
            <MemberChip key={m.id} member={m} isScanner={false} onPress={() => toggle(m)} />
          ))
        )}
        {groupTwo.length > 0 ? (
          <View style={[styles.note, { borderColor: palette.borderSubtle }]}>
            <Info size={18} color={palette.accent} />
            <Text style={[styles.noteText, { color: palette.textSecondary }]}>
              {groupTwoHasApp
                ? 'They can scan checkpoints on their own phone on the way back.'
                : 'This group will not be visible until it reaches the base.'}
            </Text>
          </View>
        ) : null}
      </GroupBox>
    </BottomSheetPanel>
  );
}

function GroupBox({
  title,
  meta,
  metaAccent = false,
  children,
}: {
  title: string;
  meta: string;
  metaAccent?: boolean;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.box,
        { borderColor: palette.borderSubtle, backgroundColor: palette.surfaceGlass },
      ]}
    >
      <View style={styles.boxHeader}>
        <Text style={[styles.boxTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[styles.meta, { color: metaAccent ? palette.accent : palette.textSecondary }]}>
          {meta}
        </Text>
      </View>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function MemberChip({
  member,
  isScanner,
  onPress,
}: {
  member: GroupMember;
  isScanner: boolean;
  onPress: () => void;
}) {
  const { palette, highContrast } = useAppTheme();
  const label = `${member.name}${member.verifiedAtLastScan ? '' : ' (Unverified)'}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={isScanner}
      accessibilityRole="button"
      accessibilityLabel={isScanner ? `${member.name}, scanner phone, stays in Group 1` : label}
      accessibilityHint={isScanner ? undefined : 'Moves this member to the other group'}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          borderColor: isScanner ? palette.accentBorder : palette.borderStrong,
          backgroundColor: isScanner
            ? palette.accentSoft
            : pressed
              ? palette.surfaceElevated
              : 'transparent',
        },
      ]}
    >
      {isScanner ? <QrCode size={18} color={palette.accent} /> : null}
      <Text style={[styles.chipText, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  close: { alignItems: 'center', justifyContent: 'center' },
  box: { borderWidth: 1, borderRadius: Radii.xl, padding: 18, gap: 14 },
  boxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  boxTitle: { fontSize: 19, fontWeight: '700', flexShrink: 1 },
  meta: { fontSize: 14, fontWeight: '500' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 18,
  },
  chipText: { fontSize: 16, fontWeight: '500' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: 14,
    width: '100%',
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19 },
  hint: { fontSize: 13.5, textAlign: 'center' },
});
