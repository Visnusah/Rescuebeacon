import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { QrGlyph } from '@/components/illustrations/TrekIllustrations';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { GlassCard } from '@/components/layout/GlassCard';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Fonts, Radii } from '@/core/theme/tokens';
import type { DraftGroupMember } from '@/domain/entities';
import { summarizeDraftGroup, TREK_RULES } from '@/domain/validators/trek.validators';
import { useTrekStore } from '@/state/useTrekStore';
import { StartTrekStepLayout } from '../components/StartTrekStepLayout';

interface StepProps {
  onBack: () => void;
  onNext: () => void;
}

const STATUS_LABEL: Record<DraftGroupMember['status'], string> = {
  leader: 'Leader',
  joined: 'Joined',
  unverified: 'Unverified',
};

/** Start a Trek 4 — Share the group code, add hikers without the app, or go solo. */
export function AddGroupStep({ onBack, onNext }: StepProps) {
  const { palette } = useAppTheme();
  const draft = useTrekStore((s) => s.draft);
  const addMemberWithoutApp = useTrekStore((s) => s.addMemberWithoutApp);
  const simulateMemberJoin = useTrekStore((s) => s.simulateMemberJoin);
  const removeMember = useTrekStore((s) => s.removeMember);
  const setSolo = useTrekStore((s) => s.setSolo);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const summary = summarizeDraftGroup(draft.members, draft.isSolo);
  const groupFull = draft.members.length >= TREK_RULES.maxGroupSize;

  const statusColor = (m: DraftGroupMember) =>
    m.status === 'leader'
      ? palette.accent
      : m.status === 'joined'
        ? palette.textPrimary
        : palette.textSecondary;

  const handleAdd = () => {
    const error = addMemberWithoutApp(name);
    setNameError(error);
    if (!error) {
      void safeHaptics.success();
      setName('');
      setAdding(false);
    }
  };

  const shareCode = async () => {
    try {
      await Share.share({
        message: `Join my RescueBeacon trek with group code ${draft.groupCode} (rb:grp:${draft.groupCode}).`,
      });
    } catch {
      // Share sheet unavailable — the code is still visible on screen.
    }
  };

  return (
    <StartTrekStepLayout
      step={4}
      onBack={onBack}
      title="Add your group"
      subtitle="Share this code so members can join on their phones."
      footer={
        <GlassButton
          label="Review trek plan"
          onPress={onNext}
          disabled={summary.total === 0}
          accessibilityHint={`Group: ${summary.label}`}
        />
      }
    >
      <SafeWidget name="GroupCodeCard">
        <GlassCard padding={22} radius={Radii.xl}>
          <View style={styles.codeRow}>
            <View style={styles.flex}>
              <Text style={[styles.codeLabel, { color: palette.textSecondary }]}>Group code</Text>
              <Text
                style={[styles.code, { color: palette.accent }]}
                accessibilityLabel={`Group code ${draft.groupCode.split('').join(' ')}`}
                selectable
              >
                {draft.groupCode}
              </Text>
            </View>
            <Pressable
              onPress={() => void shareCode()}
              accessibilityRole="button"
              accessibilityLabel="Share group code"
              style={({ pressed }) => [
                styles.qrTile,
                {
                  backgroundColor: palette.surfaceInput,
                  borderColor: palette.borderSubtle,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <QrGlyph size={58} color={palette.textPrimary} />
            </Pressable>
          </View>
        </GlassCard>
      </SafeWidget>

      <SafeWidget name="GroupMembersCard">
        <GlassCard padding={22} radius={Radii.xl}>
          {draft.members.map((m) => (
            <View key={m.id} style={styles.memberRow}>
              <Text style={[styles.memberName, { color: palette.textPrimary }]} numberOfLines={1}>
                {m.name}
                {m.status === 'leader' ? ' (You)' : ''}
              </Text>
              <Text style={[styles.memberStatus, { color: statusColor(m) }]}>
                {STATUS_LABEL[m.status]}
              </Text>
              {m.status !== 'leader' ? (
                <Pressable
                  onPress={() => {
                    void safeHaptics.tap();
                    removeMember(m.id);
                  }}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${m.name}`}
                  style={styles.removeBtn}
                >
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {draft.isSolo ? (
            <Text style={[styles.soloNote, { color: palette.textSecondary }]}>
              Trekking solo — your checkpoint logs alone drive status and escalation.
            </Text>
          ) : null}
        </GlassCard>
      </SafeWidget>

      {adding ? (
        <SafeWidget name="AddMemberForm">
          <View style={styles.addForm}>
            <GlassTextInput
              label="Hiker without the app"
              placeholder="Full name, e.g. Tenzin Sherpa"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (nameError) setNameError(null);
              }}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleAdd}
              error={nameError}
            />
            <View style={styles.buttonRow}>
              <GlassButton
                label="Cancel"
                variant="secondary"
                style={styles.half}
                onPress={() => {
                  setAdding(false);
                  setName('');
                  setNameError(null);
                }}
              />
              <GlassButton label="Add hiker" style={styles.half} onPress={handleAdd} />
            </View>
            <Text style={[styles.soloNote, { color: palette.textMuted }]}>
              Members without the app stay “Unverified” until you confirm them at a checkpoint scan.
            </Text>
          </View>
        </SafeWidget>
      ) : (
        <View style={styles.buttonRow}>
          <GlassButton
            label="Add without app"
            variant="secondary"
            style={styles.half}
            disabled={groupFull}
            onPress={() => setAdding(true)}
          />
          <GlassButton
            label={draft.isSolo ? 'Trek with a group' : 'I’m trekking solo'}
            variant="secondary"
            style={styles.half}
            onPress={() => setSolo(!draft.isSolo)}
          />
        </View>
      )}

      {!draft.isSolo ? (
        <DemoNoticeBanner
          title="Demo: no second phone?"
          subtitle="Simulate a member joining with your group code."
          actionLabel="Simulate join"
          onAction={simulateMemberJoin}
        />
      ) : null}
    </StartTrekStepLayout>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  codeLabel: {
    fontSize: 15,
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: 2,
    marginTop: 8,
  },
  qrTile: {
    width: 96,
    height: 96,
    borderRadius: Radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 10,
  },
  memberName: {
    flex: 1,
    fontSize: 17,
  },
  memberStatus: {
    fontSize: 16,
    fontWeight: '500',
  },
  removeBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soloNote: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  addForm: {
    gap: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
    width: 'auto',
  },
});
